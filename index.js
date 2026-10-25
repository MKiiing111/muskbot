require('dotenv').config();
const http = require('http');
const fs = require('fs');
const path = require('path');
const {
  Client,
  GatewayIntentBits,
  Collection,
  ActivityType,
  Events,
} = require('discord.js');
const { DisTube } = require('distube');
const { SpotifyPlugin } = require('@distube/spotify');
const { SoundCloudPlugin } = require('@distube/soundcloud');
const { YtDlpPlugin } = require('@distube/yt-dlp');
const ffmpegStatic = require('ffmpeg-static');
const registerDisTubeEvents = require('./events/distubeEvents');
const { createPlayerButtons } = require('./events/distubeEvents');

const TOKEN = (process.env.DISCORD_TOKEN || '').replace(/['"]/g, '').trim();
const PREFIX = process.env.PREFIX || '!';

// تشغيل خادم ويب مصغر لمنصات الاستضافة مثل Render (Web Service Health Check)
const PORT = process.env.PORT || 3000;
const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('MuskBot Discord Music is online! 🎵');
});
server.listen(PORT, '0.0.0.0', () => {
  console.log(`🌐 خادم الويب يعمل على المنفذ: ${PORT}`);
});

if (!TOKEN || TOKEN.trim() === '' || TOKEN.includes('ضع_التوكن')) {
  console.error('\n' + '='.repeat(60));
  console.error('❌ تنبيه: لم تقم بوضع التوكن الخاص بالبوت بعد!');
  console.error('يرجى فتح ملف .env وكتابة التوكن في خانة DISCORD_TOKEN:');
  console.error('DISCORD_TOKEN=your_bot_token_here');
  console.error('='.repeat(60) + '\n');
  process.exit(1);
}

// إنشاء عميل ديسكورد مع الانتينتات المطلوبة
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildMessages,
  ],
});

// تحديد مسار FFmpeg المناسب: أولوية لـ FFmpeg الأصلي في النظام (مثل Railway) ثم ffmpeg-static
let ffmpegPath = ffmpegStatic;
try {
  const { execSync } = require('child_process');
  execSync('ffmpeg -version', { stdio: 'ignore' });
  ffmpegPath = 'ffmpeg';
  console.log('✅ تم العثور على محرك FFmpeg الأصلي للنظام وسيتم استخدامه.');
} catch {
  if (ffmpegStatic) {
    try {
      fs.chmodSync(ffmpegStatic, 0o755);
    } catch {}
    console.log('ℹ️ سيتم استخدام مكتبة ffmpeg-static المدمجة.');
  }
}

// إعداد مشغل الموسيقى DisTube
const distube = new DisTube(client, {
  emitNewSongOnly: true,
  ffmpeg: {
    path: ffmpegPath,
  },
  plugins: [
    new SpotifyPlugin(),
    new SoundCloudPlugin(),
    new YtDlpPlugin(),
  ],
});

// تسجيل أحداث الموسيقى
registerDisTubeEvents(distube);

// تحميل الأوامر
client.commands = new Collection();
client.aliases = new Collection();

const commandsPath = path.join(__dirname, 'commands');
const commandFiles = fs.readdirSync(commandsPath).filter(file => file.endsWith('.js'));

const slashCommands = [];

for (const file of commandFiles) {
  const filePath = path.join(commandsPath, file);
  const command = require(filePath);

  if ('data' in command) {
    client.commands.set(command.data.name, command);
    slashCommands.push(command.data.toJSON());

    // تسجيل الاختصارات للأوامر النصية
    if (command.aliases && Array.isArray(command.aliases)) {
      command.aliases.forEach(alias => {
        client.aliases.set(alias, command.data.name);
      });
    }
  }
}

// عند تشغيل البوت بنجاح
client.once(Events.ClientReady, async () => {
  console.log('\n' + '='.repeat(50));
  console.log(`🤖 تم تشغيل البوت بنجاح: ${client.user.tag}`);
  console.log(`📡 الخوادم المتصل بها: ${client.guilds.cache.size}`);
  console.log('='.repeat(50));

  // تحديث حالة البوت (Status)
  client.user.setActivity({
    name: `/help | ${PREFIX}help 🎶`,
    type: ActivityType.Listening,
  });

  // تسجيل أوامر السلاش (Slash Commands) عالمياً
  try {
    console.log('⏳ جاري تسجيل أوامر السلاش (Slash Commands)...');
    await client.application.commands.set(slashCommands);
    console.log(`✅ تم تسجيل ${slashCommands.length} أمراً بنجاح في ديسكورد!`);
  } catch (error) {
    console.error('❌ حدث خطأ أثناء تسجيل أوامر السلاش:', error);
  }
});

// معالجة التفاعلات (أوامر السلاش + أزرار التحكم)
client.on(Events.InteractionCreate, async interaction => {
  // معالجة أزرار التحكم بالموسيقى
  if (interaction.isButton()) {
    const customId = interaction.customId;
    if (!customId.startsWith('btn_music_')) return;

    const memberVoice = interaction.member?.voice?.channel;
    const botVoice = interaction.guild?.members?.me?.voice?.channel;

    if (!memberVoice) {
      return interaction.reply({
        content: '❌ يجب أن تكون متواجداً في روم صوتي لاستخدام أزرار التحكم!',
        ephemeral: true,
      });
    }

    if (botVoice && botVoice.id !== memberVoice.id) {
      return interaction.reply({
        content: `❌ يجب أن تكون في نفس الروم الصوتي مع البوت (<#${botVoice.id}>)!`,
        ephemeral: true,
      });
    }

    const queue = distube.getQueue(interaction.guildId);
    if (!queue) {
      return interaction.reply({
        content: '❌ لا توجد أي موسيقى قيد التشغيل حالياً!',
        ephemeral: true,
      });
    }

    try {
      if (customId === 'btn_music_pause_resume') {
        if (queue.paused) {
          queue.resume();
          await interaction.reply({ content: '▶️ **تم استئناف تشغيل الموسيقى!**', ephemeral: true });
        } else {
          queue.pause();
          await interaction.reply({ content: '⏸️ **تم إيقاف الموسيقى مؤقتاً!**', ephemeral: true });
        }
        // تحديث شكل الزر في الرسالة
        try {
          await interaction.message.edit({ components: [createPlayerButtons(queue)] });
        } catch {}
      } else if (customId === 'btn_music_skip') {
        if (queue.songs.length <= 1 && !queue.autoplay) {
          await queue.stop();
          await interaction.reply({ content: '⏹️ **تم تخطي الأغنية وإيقاف التشغيل** (انتهت القائمة).', ephemeral: true });
        } else {
          const nextSong = await queue.skip();
          await interaction.reply({ content: `⏭️ **تم التخطي!** الأغنية التالية: **${nextSong.name}**`, ephemeral: true });
        }
      } else if (customId === 'btn_music_stop') {
        await queue.stop();
        await interaction.reply({ content: '⏹️ **تم إيقاف الموسيقى ومسح القائمة ومغادرة الروم.**', ephemeral: true });
      } else if (customId === 'btn_music_loop') {
        const nextMode = (queue.repeatMode + 1) % 3;
        queue.setRepeatMode(nextMode);
        const modeText =
          nextMode === 2
            ? '🔁 تكرار القائمة بالكامل'
            : nextMode === 1
            ? '🔂 تكرار الأغنية الحالية'
            : '❌ إيقاف التكرار';

        await interaction.reply({ content: `تم ضبط وضع التكرار إلى: **${modeText}**`, ephemeral: true });
        try {
          await interaction.message.edit({ components: [createPlayerButtons(queue)] });
        } catch {}
      } else if (customId === 'btn_music_shuffle') {
        if (queue.songs.length <= 2) {
          return interaction.reply({ content: '⚠️ لا توجد أغانٍ كافية في قائمة الانتظار لخلطها!', ephemeral: true });
        }
        queue.shuffle();
        await interaction.reply({ content: '🔀 **تم خلط قائمة الانتظار عشوائياً بنجاح!**', ephemeral: true });
      }
    } catch (err) {
      console.error('خطأ في معالجة الزر:', err);
      if (!interaction.replied && !interaction.deferred) {
        await interaction.reply({ content: `⚠️ تعذر تنفيذ العملية: ${err.message || err}`, ephemeral: true }).catch(() => {});
      }
    }
    return;
  }

  // معالجة أوامر السلاش
  if (interaction.isChatInputCommand()) {
    const command = client.commands.get(interaction.commandName);
    if (!command || !command.executeSlash) return;

    try {
      await command.executeSlash(interaction, { client, distube, prefix: PREFIX });
    } catch (error) {
      console.error(`خطأ أثناء تنفيذ الأمر ${interaction.commandName}:`, error);
      const errorResponse = {
        content: '❌ حدث خطأ غير متوقع أثناء تنفيذ هذا الأمر!',
        ephemeral: true,
      };
      if (interaction.replied || interaction.deferred) {
        await interaction.followUp(errorResponse).catch(() => {});
      } else {
        await interaction.reply(errorResponse).catch(() => {});
      }
    }
  }
});

// معالجة الأوامر النصية العادية (Prefix Commands)
client.on(Events.MessageCreate, async message => {
  if (message.author.bot || !message.guild) return;
  if (!message.content.startsWith(PREFIX)) return;

  const args = message.content.slice(PREFIX.length).trim().split(/ +/);
  const commandName = args.shift().toLowerCase();

  const actualCommandName = client.aliases.get(commandName) || commandName;
  const command = client.commands.get(actualCommandName);

  if (!command || !command.executePrefix) return;

  try {
    await command.executePrefix(message, args, { client, distube, prefix: PREFIX });
  } catch (error) {
    console.error(`خطأ أثناء تنفيذ الأمر ${commandName}:`, error);
    message.reply('❌ حدث خطأ أثناء تنفيذ الأمر!').catch(() => {});
  }
});

// معالجة أخطاء العميل والاتصال لمنع التوقف
client.on('error', error => {
  console.error('⚠️ Discord Client Error:', error);
});

client.on('warn', warning => {
  console.warn('⚠️ Discord Client Warning:', warning);
});

client.rest.on('error', error => {
  console.error('⚠️ Discord REST Error:', error);
});

// منع توقف البوت عند الأخطاء غير المتوقعة
process.on('unhandledRejection', (reason, promise) => {
  console.error('⚠️ Unhandled Rejection at:', promise, 'reason:', reason);
});

process.on('uncaughtException', error => {
  console.error('⚠️ Uncaught Exception:', error?.stack || error);
});

// معالجة إشارات الإيقاف لإغلاق الاتصال بأمان
process.on('SIGTERM', () => {
  console.log('Received SIGTERM, closing client...');
  client.destroy();
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('Received SIGINT, closing client...');
  client.destroy();
  process.exit(0);
});

// تسجيل الدخول
client.login(TOKEN).catch(error => {
  console.error('❌ فشل تسجيل دخول البوت إلى ديسكورد:', error);
});
