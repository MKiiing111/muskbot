const dns = require("node:dns");
if (typeof dns.setDefaultResultOrder === "function") {
    dns.setDefaultResultOrder("ipv4first");
}

require("dotenv").config();
const http = require("http");
const { execSync } = require("child_process");
const {
    Client,
    GatewayIntentBits,
    SlashCommandBuilder,
    ActivityType,
    EmbedBuilder,
    PermissionsBitField,
    MessageFlags,
    Events
} = require("discord.js");
const { DisTube } = require("distube");
const { SpotifyPlugin } = require("@distube/spotify");
const { SoundCloudPlugin } = require("@distube/soundcloud");
const { YtDlpPlugin } = require("@distube/yt-dlp");
const { GoogleGenerativeAI } = require("@google/generative-ai");
const registerDisTubeEvents = require("./events/distubeEvents");

// 🌐 خادم الويب للـ Health Check على Render
const PORT = process.env.PORT || 3000;
const server = http.createServer((req, res) => {
    res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("KingBot Online! 👑");
});
server.listen(PORT, "0.0.0.0", () => {
    console.log(`🌐 خادم الويب يعمل على 0.0.0.0:${PORT} (Render Healthcheck Ready)`);
});

// تحديد مسار FFmpeg (أولوية النظام Docker/apt-get ثم ffmpeg-static)
let ffmpegPath = "ffmpeg";
try {
    execSync("ffmpeg -version", { stdio: "ignore" });
    console.log("✅ FFmpeg متاح من النظام (system ffmpeg)");
} catch {
    try {
        ffmpegPath = require("ffmpeg-static") || "ffmpeg";
        console.log("✅ FFmpeg متاح من ffmpeg-static:", ffmpegPath);
    } catch {
        console.error("❌ FFmpeg غير متاح!");
    }
}

// 🟩 إعداد عميل ديسكورد مع جميع الصلاحيات اللازمة (بما فيها الصوت)
const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildVoiceStates,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildPresences,
    ]
});

// مراقبة أحداث الاتصال والتصحيح
client.on("debug", msg => console.log(`[DEBUG] ${msg}`));

// 🎵 تهيئة مشغل الموسيقى DisTube (مطابق لـ muskbot)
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

// 🟩 قائمة الأذكار
const azkar = [
    "سبحان الله وبحمده، سبحان الله العظيم",
    "لا إله إلا الله وحده لا شريك له، له الملك وله الحمد وهو على كل شيء قدير",
    "اللهم صل وسلم على نبينا محمد",
    "أستغفر الله العظيم وأتوب إليه",
    "اللهم إني أسألك العفو والعافية",
    "اللهم إني أعوذ بك من الهم والحزن، والعجز والكسل، والبخل والجبن، وضلع الدين وغلبة الرجال",
    "اللهم إني أعوذ بك من جهد البلاء ودرك الشقاء وسوء القضاء وشماتة الأعداء",
    "اللهم آتنا في الدنيا حسنة وفي الآخرة حسنة وقنا عذاب النار",
    "اللهم إني أسألك الهدى والتقى والعفاف والغنى",
    "اللهم إني أعوذ بك من زوال نعمتك وتحول عافيتك وفجاءة نقمتك وجميع سخطك",
    "اللهم إني أعوذ بك من شر ما عملت ومن شر ما لم أعمل",
    "اللهم إني أعوذ بك من شر سمعي ومن شر بصري ومن شر لساني ومن شر قلبي ومن شر منيي",
    "اللهم مصرف القلوب صرف قلوبنا على طاعتك",
    "اللهم إني أعوذ بك من منكرات الأخلاق والأعمال والأهواء",
    "اللهم إني أعوذ بك من قلب لا يخشع ومن دعاء لا يسمع ومن نفس لا تشبع ومن علم لا ينفع",
    "اللهم إني أسألك الجنة وأعوذ بك من النار",
    "اللهم إني أسألك رضاك والجنة وأعوذ بك من سخطك والنار",
    "اللهم إني أسألك العفو والعافية في الدنيا والآخرة",
    "اللهم إني أسألك من الخير كله عاجله وآجله ما علمت منه وما لم أعلم",
    "اللهم لا تدع لنا ذنباً إلا غفرته ولا هماً إلا فرجته ولا ديناً إلا قضيته ولا حاجة من حوائج الدنيا والآخرة إلا قضيتها يا أرحم الراحمين"
];

// 🟩 الإعدادات
const config = {
    azkarChannelId: (process.env.AZKAR_CHANNEL_ID || "1378920391799738490").trim(),
    rainbowRoleName: (process.env.RAINBOW_ROLE_NAME || "Rainbow").trim(),
    welcomeChannelName: (process.env.WELCOME_CHANNEL_NAME || "welcome").trim(),
    prefix: (process.env.PREFIX || "!").trim(),
    aiChannelId: (process.env.AI_CHANNEL_ID || "1517558620986806332").trim(),
};

// 🟩 تهيئة Gemini AI
let model = null;
if (process.env.GEMINI_API_KEY) {
    try {
        const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY.trim());
        model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
    } catch (e) {
        console.error("Gemini Init Error:", e);
    }
}

// 🟩 دوال مساعدة للموسيقى والمساعدة
function createProgressBar(current, total, size = 15) {
    if (!total || total === 0) return "🔘" + "▬".repeat(size);
    const progress = Math.min(Math.max(current / total, 0), 1);
    const progressIndex = Math.round(progress * size);
    const emptyProgress = Math.max(size - progressIndex, 0);
    return "▬".repeat(progressIndex) + "🔘" + "▬".repeat(emptyProgress);
}

function buildQueueEmbed(queue) {
    const currentSong = queue.songs[0];
    const upcomingSongs = queue.songs.slice(1, 11);

    let description = `🎶 **قيد التشغيل الآن:**\n[${currentSong.name}](${currentSong.url}) | \`${currentSong.formattedDuration}\` - طلب: ${currentSong.user}\n\n`;

    if (upcomingSongs.length > 0) {
        description += `📜 **الأغاني القادمة:**\n`;
        description += upcomingSongs
            .map((song, index) => `**${index + 1}.** [${song.name}](${song.url}) | \`${song.formattedDuration}\` - طلب: ${song.user}`)
            .join("\n");

        if (queue.songs.length > 11) {
            description += `\n\n*... والمزيد (${queue.songs.length - 11} مقاطع إضافية)*`;
        }
    } else {
        description += `*لا توجد مقاطع قادمة في قائمة الانتظار.*`;
    }

    return new EmbedBuilder()
        .setTitle("📋 قائمة الانتظار الحالية")
        .setColor("#0099ff")
        .setDescription(description)
        .addFields(
            { name: "🔢 إجمالي المقاطع", value: `${queue.songs.length}`, inline: true },
            { name: "⏱️ المدة الإجمالية", value: `${queue.formattedDuration}`, inline: true },
            { name: "🔊 مستوى الصوت", value: `${queue.volume}%`, inline: true }
        )
        .setFooter({ text: "KingBot Music 👑" })
        .setTimestamp();
}

function buildNowPlayingEmbed(queue) {
    const song = queue.songs[0];
    const progressBar = createProgressBar(queue.currentTime, song.duration, 16);
    const repeatModeStr = queue.repeatMode === 2 ? "🔁 القائمة كاملة" : queue.repeatMode === 1 ? "🔂 الأغنية الحالية" : "❌ معطل";

    return new EmbedBuilder()
        .setTitle("🎶 المقطع قيد التشغيل الآن")
        .setDescription(`**[${song.name}](${song.url})**\n\n\`${queue.formattedCurrentTime}\` ${progressBar} \`${song.formattedDuration}\``)
        .setColor("#0099ff")
        .setThumbnail(song.thumbnail)
        .addFields(
            { name: "👤 طلب بواسطة", value: `${song.user}`, inline: true },
            { name: "🔊 مستوى الصوت", value: `${queue.volume}%`, inline: true },
            { name: "🔁 وضع التكرار", value: repeatModeStr, inline: true }
        )
        .setFooter({ text: `المصدر: ${song.source || "Online"} | KingBot 👑` })
        .setTimestamp();
}

function buildHelpEmbed(prefix = "!") {
    return new EmbedBuilder()
        .setTitle("👑 قائمة أوامر KingBot (سلاش وبريفكس)")
        .setColor("#0099ff")
        .setDescription(`البادئة الحالية: \`${prefix}\`\nجميع الأوامر مدعومة أيضاً بالسلاش (\`/\`)!\nيدعم التشغيل من: **YouTube**, **Spotify**, **SoundCloud**, والروابط المباشرة.`)
        .addFields(
            {
                name: "🎵 أوامر الموسيقى (Music)",
                value:
                    `• \`/play <اسم/رابط>\` أو \`${prefix}play\` - تشغيل أغنية أو تراك صوتي\n` +
                    `• \`/pause\` أو \`${prefix}pause\` - إيقاف مؤقت\n` +
                    `• \`/resume\` أو \`${prefix}resume\` - استئناف التشغيل\n` +
                    `• \`/skip\` أو \`${prefix}skip\` - تخطي المقطع الحالي\n` +
                    `• \`/stop\` أو \`${prefix}stop\` - إيقاف ومغادرة الروم الصوتي\n` +
                    `• \`/queue\` أو \`${prefix}queue\` - عرض قائمة الانتظار\n` +
                    `• \`/nowplaying\` أو \`${prefix}np\` - تفاصيل المقطع الحالي وشريط التقدم\n` +
                    `• \`/volume [1-100]\` أو \`${prefix}volume\` - تعديل مستوى الصوت\n` +
                    `• \`/loop <وضع>\` أو \`${prefix}loop\` - تكرار المقطع أو القائمة\n` +
                    `• \`/shuffle\` أو \`${prefix}shuffle\` - خلط المقاطع عشوائياً`
            },
            {
                name: "🛡️ أوامر الإدارة والإشراف",
                value:
                    `• \`/kick <عضو> [سبب]\` - طرد عضو من السيرفر\n` +
                    `• \`/ban <عضو> [سبب]\` - حظر عضو من السيرفر\n` +
                    `• \`/timeout <عضو> <دقائق> [سبب]\` - إعطاء تايم آوت لعضو`
            },
            {
                name: "🎉 أوامر عامة وتسلية",
                value:
                    `• \`/zikr\` - إرسال ذكر وأجر عشوائي\n` +
                    `• \`/ping\` - فحص سرعة استجابة البوت\n` +
                    `• \`/8ball <سؤال>\` - استشارة كرة الحظ\n` +
                    `• \`/coinflip\` - قرعة ملك وكتابة\n` +
                    `• \`/dice\` - رمي النرد\n` +
                    `• \`/userinfo [عضو]\` - معلومات العضو\n` +
                    `• \`/serverinfo\` - معلومات السيرفر\n` +
                    `• \`/invite\` - رابط دعوة البوت\n` +
                    `• \`/help\` - عرض هذه القائمة`
            }
        )
        .setFooter({ text: "KingBot Music 👑" })
        .setTimestamp();
}

// 🟩 تعريف أوامر السلاش (الأصلية + الموسيقى)
const slashCommands = [
    // --- الأوامر الأصلية ---
    new SlashCommandBuilder().setName("zikr").setDescription("يرسل ذكر عشوائي"),
    new SlashCommandBuilder().setName("ping").setDescription("يعرض سرعة استجابة البوت"),
    new SlashCommandBuilder().setName("help").setDescription("عرض قائمة الأوامر المتاحة وكيفية الاستخدام"),
    new SlashCommandBuilder().setName("invite").setDescription("عرض رابط دعوة البوت"),
    new SlashCommandBuilder()
        .setName("kick")
        .setDescription("يطرد عضواً من السيرفر")
        .addUserOption(option => option.setName("عضو").setDescription("العضو المراد طرده").setRequired(true))
        .addStringOption(option => option.setName("السبب").setDescription("سبب الطرد").setRequired(false)),
    new SlashCommandBuilder()
        .setName("ban")
        .setDescription("يحظر عضواً من السيرفر")
        .addUserOption(option => option.setName("عضو").setDescription("العضو المراد حظره").setRequired(true))
        .addStringOption(option => option.setName("السبب").setDescription("سبب الحظر").setRequired(false)),
    new SlashCommandBuilder()
        .setName("timeout")
        .setDescription("يعطي تايم آوت لعضو")
        .addUserOption(option => option.setName("عضو").setDescription("العضو المراد إعطاؤه تايم آوت").setRequired(true))
        .addIntegerOption(option => option.setName("المدة").setDescription("مدة التايم آوت بالدقائق").setRequired(true))
        .addStringOption(option => option.setName("السبب").setDescription("سبب التايم آوت").setRequired(false)),
    new SlashCommandBuilder()
        .setName("8ball")
        .setDescription("يسأل كرة الحظ سؤالاً")
        .addStringOption(option => option.setName("سؤالك").setDescription("السؤال الذي تريد طرحه").setRequired(true)),
    new SlashCommandBuilder().setName("coinflip").setDescription("يقلب عملة معدنية"),
    new SlashCommandBuilder().setName("dice").setDescription("يرمي النرد"),
    new SlashCommandBuilder()
        .setName("userinfo")
        .setDescription("يعرض معلومات عن عضو")
        .addUserOption(option => option.setName("عضو").setDescription("العضو المراد عرض معلوماته").setRequired(false)),
    new SlashCommandBuilder().setName("serverinfo").setDescription("يعرض معلومات عن السيرفر"),

    // --- أوامر الموسيقى (DisTube) ---
    new SlashCommandBuilder()
        .setName("play")
        .setDescription("تشغيل مقطع صوتي أو أغنية (يوتيوب، سبوتيفاي، ساوندكلاود أو بحث)")
        .addStringOption(option => option.setName("query").setDescription("اسم الأغنية أو الرابط").setRequired(true)),
    new SlashCommandBuilder().setName("pause").setDescription("إيقاف تشغيل الموسيقى مؤقتاً"),
    new SlashCommandBuilder().setName("resume").setDescription("استئناف تشغيل الموسيقى المتوقفة"),
    new SlashCommandBuilder().setName("skip").setDescription("تخطي المقطع الحالي"),
    new SlashCommandBuilder().setName("stop").setDescription("إيقاف الموسيقى ومسح قائمة الانتظار ومغادرة الروم"),
    new SlashCommandBuilder().setName("queue").setDescription("عرض قائمة المقاطع الحالية وفي الانتظار"),
    new SlashCommandBuilder().setName("nowplaying").setDescription("عرض تفاصيل المقطع الذي يعمل حالياً"),
    new SlashCommandBuilder()
        .setName("volume")
        .setDescription("تعديل مستوى الصوت (1-100)")
        .addIntegerOption(option => option.setName("amount").setDescription("مستوى الصوت بالنسبة المئوية (1-100)").setMinValue(1).setMaxValue(100).setRequired(false)),
    new SlashCommandBuilder()
        .setName("loop")
        .setDescription("تغيير وضع تكرار الأغاني")
        .addIntegerOption(option =>
            option.setName("mode").setDescription("اختر وضع التكرار").setRequired(true)
                .addChoices(
                    { name: "❌ إيقاف التكرار (Off)", value: 0 },
                    { name: "🔂 تكرار المقطع الحالي (Song)", value: 1 },
                    { name: "🔁 تكرار القائمة بالكامل (Queue)", value: 2 }
                )
        ),
    new SlashCommandBuilder().setName("shuffle").setDescription("خلط قائمة الانتظار عشوائياً"),
];

// 🟩 عند جاهزية البوت (تسجيل الأوامر عالمياً كما في muskbot)
client.once(Events.ClientReady, async () => {
    console.log("\n" + "=".repeat(50));
    console.log(`🤖 تم تشغيل البوت بنجاح: ${client.user.tag}`);
    console.log(`📡 الخوادم المتصل بها: ${client.guilds.cache.size}`);
    console.log("=".repeat(50));

    // تسجيل الأوامر عالمياً عبر ديسكورد API
    try {
        console.log("⏳ جاري تسجيل وتحديث أوامر السلاش في ديسكورد...");
        const commandsPayload = slashCommands.map(cmd => typeof cmd.toJSON === "function" ? cmd.toJSON() : cmd);
        await client.application.commands.set(commandsPayload);
        console.log(`✅ تم تسجيل ${commandsPayload.length} أمراً بنجاح في ديسكورد!`);
    } catch (error) {
        console.error("❌ حدث خطأ أثناء تسجيل أوامر السلاش:", error);
    }

    // 🕒 إرسال الأذكار كل 10 دقائق
    setInterval(() => {
        const channel = client.channels.cache.get(config.azkarChannelId);
        if (!channel) return;
        const randomZikr = azkar[Math.floor(Math.random() * azkar.length)];
        const zikrEmbed = new EmbedBuilder()
            .setColor("#0099ff")
            .setDescription(`**${randomZikr}**\n\n--------------------`);
        channel.send({ embeds: [zikrEmbed] }).catch(() => {});
    }, 10 * 60 * 1000);

    // 🟩 الحالة المتغيرة تلقائياً
    const statuses = [
        { name: "📿 الأذكار", type: ActivityType.Listening },
        { name: "🎵 الموسيقى والقرآن", type: ActivityType.Listening },
        { name: "💻 تطوير بوتات", type: ActivityType.Playing },
        { name: "By King 👑", type: ActivityType.Listening }
    ];

    let index = 0;
    function updateStatus() {
        const status = statuses[index];
        try {
            client.user.setPresence({
                activities: [{ name: status.name, type: status.type }],
                status: "online"
            });
        } catch (error) {
            console.error("Status Error:", error);
        }
        index = (index + 1) % statuses.length;
    }
    updateStatus();
    setInterval(updateStatus, 60 * 1000);
});

// 🌈 تغيير لون الرينبو رول كل 30 ثانية
setInterval(() => {
    const guild = client.guilds.cache.first();
    if (!guild) return;
    const role = guild.roles.cache.find(r => r.name === config.rainbowRoleName);
    if (!role) return;
    const randomColor = `#${Math.floor(Math.random() * 16777215).toString(16).padStart(6, "0")}`;
    role.setColor(randomColor).catch(() => {});
}, 30 * 1000);

// 🟩 الترحيب بالعضو الجديد
client.on("guildMemberAdd", async member => {
    try {
        const welcomeChannel = member.guild.channels.cache.find(channel => channel.name === config.welcomeChannelName);
        if (!welcomeChannel) return;

        const welcomeEmbed = new EmbedBuilder()
            .setColor("#00FF00")
            .setTitle("مرحبًا بك في السيرفر!")
            .setDescription(`**${member.user.tag}**، أهلاً وسهلاً بك في سيرفرنا! نتمنى لك وقتاً ممتعاً هنا!`)
            .setThumbnail(member.user.displayAvatarURL())
            .setFooter({ text: `انضم في: ${member.joinedAt ? member.joinedAt.toDateString() : "الآن"}` });

        await welcomeChannel.send({ embeds: [welcomeEmbed] });
    } catch (error) {
        console.error("❌ خطأ في إرسال رسالة الترحيب:", error);
    }
});

// 🟩 معالجة أوامر السلاش (Slash Commands Interaction)
client.on(Events.InteractionCreate, async interaction => {
    if (!interaction.isChatInputCommand()) return;

    const { commandName } = interaction;
    console.log(`[CMD] /${commandName} by ${interaction.user.tag}`);

    try {
        // --- أوامر الموسيقى ---
        if (commandName === "play") {
            const voiceChannel = interaction.member?.voice?.channel;
            if (!voiceChannel) {
                return interaction.reply({
                    content: "❌ يجب أن تكون متواجداً في روم صوتي أولاً لتشغيل الموسيقى!",
                    flags: MessageFlags.Ephemeral,
                });
            }

            const botVoiceChannel = interaction.guild.members.me?.voice?.channel;
            if (botVoiceChannel && botVoiceChannel.id !== voiceChannel.id) {
                return interaction.reply({
                    content: `❌ البوت متواجد حالياً في روم صوتي آخر (<#${botVoiceChannel.id}>)!`,
                    flags: MessageFlags.Ephemeral,
                });
            }

            const query = interaction.options.getString("query");
            await interaction.deferReply();

            try {
                await distube.play(voiceChannel, query, {
                    textChannel: interaction.channel,
                    member: interaction.member,
                });
                await interaction.editReply({
                    content: `🔍 **جاري البحث والتشغيل:** \`${query}\`...`,
                });
            } catch (error) {
                console.error("Play Error:", error);
                await interaction.editReply({
                    content: `❌ حدث خطأ أثناء محاولة التشغيل: ${error.message || error}`,
                });
            }
            return;
        }

        if (commandName === "pause") {
            const queue = distube.getQueue(interaction.guildId);
            if (!queue) {
                return interaction.reply({ content: "❌ لا توجد أي موسيقى قيد التشغيل حالياً!", flags: MessageFlags.Ephemeral });
            }
            if (queue.paused) {
                return interaction.reply({ content: "⚠️ الموسيقى متوقفة مؤقتاً بالفعل!", flags: MessageFlags.Ephemeral });
            }
            queue.pause();
            return interaction.reply("⏸️ **تم إيقاف التشغيل مؤقتاً.** استخدم `/resume` للاستئناف.");
        }

        if (commandName === "resume") {
            const queue = distube.getQueue(interaction.guildId);
            if (!queue) {
                return interaction.reply({ content: "❌ لا توجد أي موسيقى قيد التشغيل حالياً!", flags: MessageFlags.Ephemeral });
            }
            if (!queue.paused) {
                return interaction.reply({ content: "⚠️ الموسيقى قيد التشغيل بالفعل وليست متوقفة مؤقتاً!", flags: MessageFlags.Ephemeral });
            }
            queue.resume();
            return interaction.reply("▶️ **تم استئناف تشغيل الموسيقى بنجاح!**");
        }

        if (commandName === "skip") {
            const queue = distube.getQueue(interaction.guildId);
            if (!queue) {
                return interaction.reply({ content: "❌ لا توجد أي موسيقى قيد التشغيل حالياً!", flags: MessageFlags.Ephemeral });
            }
            try {
                if (queue.songs.length <= 1 && !queue.autoplay) {
                    await queue.stop();
                    return interaction.reply("⏹️ **تم تخطي الأغنية وإيقاف التشغيل** (لا توجد أغانٍ أخرى في قائمة الانتظار).");
                }
                const song = await queue.skip();
                return interaction.reply(`⏭️ **تم التخطي!** المقطع التالي: **${song.name}**`);
            } catch (error) {
                return interaction.reply({ content: `⚠️ تعذر التخطي: ${error.message || error}`, flags: MessageFlags.Ephemeral });
            }
        }

        if (commandName === "stop") {
            const queue = distube.getQueue(interaction.guildId);
            if (!queue) {
                return interaction.reply({ content: "❌ لا توجد أي موسيقى قيد التشغيل حالياً!", flags: MessageFlags.Ephemeral });
            }
            await queue.stop();
            return interaction.reply("⏹️ **تم إيقاف الموسيقى ومسح قائمة الانتظار ومغادرة الروم الصوتي.**");
        }

        if (commandName === "queue") {
            const queue = distube.getQueue(interaction.guildId);
            if (!queue || !queue.songs.length) {
                return interaction.reply({ content: "❌ قائمة الانتظار فارغة حالياً!", flags: MessageFlags.Ephemeral });
            }
            return interaction.reply({ embeds: [buildQueueEmbed(queue)] });
        }

        if (commandName === "nowplaying") {
            const queue = distube.getQueue(interaction.guildId);
            if (!queue || !queue.songs.length) {
                return interaction.reply({ content: "❌ لا توجد أي موسيقى قيد التشغيل حالياً!", flags: MessageFlags.Ephemeral });
            }
            return interaction.reply({ embeds: [buildNowPlayingEmbed(queue)] });
        }

        if (commandName === "volume") {
            const queue = distube.getQueue(interaction.guildId);
            if (!queue) {
                return interaction.reply({ content: "❌ لا توجد أي موسيقى قيد التشغيل حالياً!", flags: MessageFlags.Ephemeral });
            }
            const amount = interaction.options.getInteger("amount");
            if (amount === null) {
                return interaction.reply(`🔊 مستوى الصوت الحالي هو: **${queue.volume}%**`);
            }
            queue.setVolume(amount);
            return interaction.reply(`🔊 تم ضبط مستوى الصوت بنجاح إلى: **${amount}%**`);
        }

        if (commandName === "loop") {
            const queue = distube.getQueue(interaction.guildId);
            if (!queue) {
                return interaction.reply({ content: "❌ لا توجد أي موسيقى قيد التشغيل حالياً!", flags: MessageFlags.Ephemeral });
            }
            const mode = interaction.options.getInteger("mode");
            queue.setRepeatMode(mode);
            const modeText = mode === 2 ? "🔁 تكرار القائمة بالكامل" : mode === 1 ? "🔂 تكرار المقطع الحالي" : "❌ إيقاف التكرار";
            return interaction.reply(`وضع التكرار الحالي: **${modeText}**`);
        }

        if (commandName === "shuffle") {
            const queue = distube.getQueue(interaction.guildId);
            if (!queue) {
                return interaction.reply({ content: "❌ لا توجد أي موسيقى قيد التشغيل حالياً!", flags: MessageFlags.Ephemeral });
            }
            if (queue.songs.length <= 2) {
                return interaction.reply({ content: "⚠️ يجب أن يتوفر على الأقل مقطعان في قائمة الانتظار لخلطهما!", flags: MessageFlags.Ephemeral });
            }
            queue.shuffle();
            return interaction.reply("🔀 **تم خلط قائمة الانتظار عشوائياً بنجاح!**");
        }

        // --- الأوامر الأصلية ---
        if (commandName === "help") {
            return interaction.reply({ embeds: [buildHelpEmbed(config.prefix)] });
        }

        if (commandName === "zikr") {
            const randomZikr = azkar[Math.floor(Math.random() * azkar.length)];
            const zikrEmbed = new EmbedBuilder()
                .setColor("#0099ff")
                .setDescription(`**${randomZikr}**`);
            return interaction.reply({ embeds: [zikrEmbed] });
        }

        if (commandName === "ping") {
            const pingEmbed = new EmbedBuilder()
                .setColor("#0099ff")
                .setDescription(`🏓 سرعة الاستجابة: **${client.ws.ping}ms**`);
            return interaction.reply({ embeds: [pingEmbed] });
        }

        if (commandName === "invite") {
            const clientId = (process.env.CLIENT_ID || client.user.id).trim();
            const inviteURL = `https://discord.com/api/oauth2/authorize?client_id=${clientId}&permissions=8&scope=bot%20applications.commands`;
            const inviteEmbed = new EmbedBuilder()
                .setColor("#0099ff")
                .setTitle("دعوة البوت")
                .setDescription(`🔗 [اضغط هنا لدعوة البوت](${inviteURL})`);
            return interaction.reply({ embeds: [inviteEmbed], flags: MessageFlags.Ephemeral });
        }

        if (commandName === "kick") {
            if (!interaction.member.permissions.has(PermissionsBitField.Flags.KickMembers)) {
                return interaction.reply({ content: "ليس لديك الصلاحيات الكافية لاستخدام هذا الأمر.", flags: MessageFlags.Ephemeral });
            }
            const member = interaction.options.getMember("عضو");
            const reason = interaction.options.getString("السبب") || "لا يوجد سبب";
            if (!member) return interaction.reply({ content: "لم يتم العثور على العضو.", flags: MessageFlags.Ephemeral });
            if (!member.kickable) return interaction.reply({ content: "لا يمكنني طرد هذا العضو.", flags: MessageFlags.Ephemeral });

            await member.kick(reason);
            const kickEmbed = new EmbedBuilder()
                .setColor("#ff0000")
                .setDescription(`✅ تم طرد ${member.user.tag} بنجاح. السبب: ${reason}`);
            return interaction.reply({ embeds: [kickEmbed] });
        }

        if (commandName === "ban") {
            if (!interaction.member.permissions.has(PermissionsBitField.Flags.BanMembers)) {
                return interaction.reply({ content: "ليس لديك الصلاحيات الكافية لاستخدام هذا الأمر.", flags: MessageFlags.Ephemeral });
            }
            const member = interaction.options.getMember("عضو");
            const reason = interaction.options.getString("السبب") || "لا يوجد سبب";
            if (!member) return interaction.reply({ content: "لم يتم العثور على العضو.", flags: MessageFlags.Ephemeral });
            if (!member.bannable) return interaction.reply({ content: "لا يمكنني حظر هذا العضو.", flags: MessageFlags.Ephemeral });

            await member.ban({ reason });
            const banEmbed = new EmbedBuilder()
                .setColor("#ff0000")
                .setDescription(`✅ تم حظر ${member.user.tag} بنجاح. السبب: ${reason}`);
            return interaction.reply({ embeds: [banEmbed] });
        }

        if (commandName === "timeout") {
            if (!interaction.member.permissions.has(PermissionsBitField.Flags.ModerateMembers)) {
                return interaction.reply({ content: "ليس لديك الصلاحيات الكافية لاستخدام هذا الأمر.", flags: MessageFlags.Ephemeral });
            }
            const member = interaction.options.getMember("عضو");
            const duration = interaction.options.getInteger("المدة");
            const reason = interaction.options.getString("السبب") || "لا يوجد سبب";
            if (!member) return interaction.reply({ content: "لم يتم العثور على العضو.", flags: MessageFlags.Ephemeral });
            if (member.isCommunicationDisabled()) return interaction.reply({ content: "هذا العضو لديه تايم آوت بالفعل.", flags: MessageFlags.Ephemeral });
            if (member.id === interaction.user.id) return interaction.reply({ content: "لا يمكنك إعطاء تايم آوت لنفسك.", flags: MessageFlags.Ephemeral });

            await member.timeout(duration * 60 * 1000, reason);
            const timeoutEmbed = new EmbedBuilder()
                .setColor("#ffcc00")
                .setDescription(`✅ تم إعطاء ${member.user.tag} تايم آوت لمدة ${duration} دقيقة. السبب: ${reason}`);
            return interaction.reply({ embeds: [timeoutEmbed] });
        }

        if (commandName === "8ball") {
            const question = interaction.options.getString("سؤالك");
            const responses = [
                "نعم بالتأكيد.", "بالتأكيد لا.", "ربما.", "من المحتمل.", "لا أستطيع التنبؤ بذلك الآن.",
                "الآفاق جيدة.", "الآفاق ليست جيدة.", "اسأل لاحقاً.", "لا تعتمد على ذلك.", "يبدو جيداً."
            ];
            const randomResponse = responses[Math.floor(Math.random() * responses.length)];
            const ballEmbed = new EmbedBuilder()
                .setColor("#0099ff")
                .setTitle("🎱 كرة الحظ")
                .addFields(
                    { name: "السؤال:", value: question },
                    { name: "الإجابة:", value: randomResponse }
                );
            return interaction.reply({ embeds: [ballEmbed] });
        }

        if (commandName === "coinflip") {
            const result = Math.random() < 0.5 ? "ملك 👑" : "كتابة 🦅";
            const coinEmbed = new EmbedBuilder()
                .setColor("#0099ff")
                .setTitle("🪙 نتيجة القرعة")
                .setDescription(`النتيجة هي: **${result}**`);
            return interaction.reply({ embeds: [coinEmbed] });
        }

        if (commandName === "dice") {
            const result = Math.floor(Math.random() * 6) + 1;
            const diceEmbed = new EmbedBuilder()
                .setColor("#0099ff")
                .setTitle("🎲 رمي النرد")
                .setDescription(`الرقم الذي ظهر هو: **${result}**`);
            return interaction.reply({ embeds: [diceEmbed] });
        }

        if (commandName === "userinfo") {
            const user = interaction.options.getUser("عضو") || interaction.user;
            const member = interaction.guild.members.cache.get(user.id);
            const userInfoEmbed = new EmbedBuilder()
                .setColor("#00FFFF")
                .setTitle(`معلومات عن المستخدم: ${user.tag}`)
                .setThumbnail(user.displayAvatarURL({ dynamic: true }))
                .addFields(
                    { name: "الاسم", value: user.username, inline: true },
                    { name: "الآيدي", value: user.id, inline: true },
                    { name: "تاريخ الانضمام لديسكورد", value: `<t:${Math.floor(user.createdAt.getTime() / 1000)}:D>`, inline: true },
                    { name: "تاريخ الانضمام للسيرفر", value: member?.joinedAt ? `<t:${Math.floor(member.joinedAt.getTime() / 1000)}:D>` : "غير متوفر", inline: true },
                    { name: "الأدوار", value: member?.roles.cache.map(role => role.toString()).join(", ") || "لا يوجد أدوار", inline: false }
                )
                .setFooter({ text: `طلب بواسطة ${interaction.user.tag}` });
            return interaction.reply({ embeds: [userInfoEmbed] });
        }

        if (commandName === "serverinfo") {
            const guild = interaction.guild;
            const owner = await guild.fetchOwner();
            const serverInfoEmbed = new EmbedBuilder()
                .setColor("#00FFFF")
                .setTitle(`معلومات عن السيرفر: ${guild.name}`)
                .setThumbnail(guild.iconURL({ dynamic: true }))
                .addFields(
                    { name: "اسم السيرفر", value: guild.name, inline: true },
                    { name: "آيدي السيرفر", value: guild.id, inline: true },
                    { name: "المالك", value: owner.user.tag, inline: true },
                    { name: "عدد الأعضاء", value: guild.memberCount.toString(), inline: true },
                    { name: "تاريخ إنشاء السيرفر", value: `<t:${Math.floor(guild.createdAt.getTime() / 1000)}:D>`, inline: true },
                    { name: "مستوى التحقق", value: guild.verificationLevel.toString(), inline: true }
                )
                .setFooter({ text: `طلب بواسطة ${interaction.user.tag}` });
            return interaction.reply({ embeds: [serverInfoEmbed] });
        }

    } catch (error) {
        console.error(`❌ خطأ في تنفيذ الأمر ${commandName}:`, error);
        const errorResponse = { content: "حدث خطأ أثناء تنفيذ الأمر.", flags: MessageFlags.Ephemeral };
        if (interaction.replied || interaction.deferred) {
            await interaction.followUp(errorResponse).catch(() => {});
        } else {
            await interaction.reply(errorResponse).catch(() => {});
        }
    }
});

// 🟩 معالجة الأوامر النصية العادية (Prefix Commands)
client.on(Events.MessageCreate, async message => {
    if (message.author.bot || !message.guild) return;

    // التعامل مع روم الذكاء الاصطناعي (Gemini)
    if (config.aiChannelId && message.channel.id === config.aiChannelId) {
        if (!model) return;
        try {
            await message.channel.sendTyping();
            const result = await model.generateContent(message.content);
            const response = await result.response;
            const text = response.text();

            if (text.length > 2000) {
                const chunks = text.match(/[^]{1,2000}/g);
                for (const chunk of chunks) {
                    await message.reply(chunk);
                }
            } else {
                await message.reply(text);
            }
        } catch (error) {
            console.error("❌ خطأ من Gemini:", error);
            await message.reply("عذراً، حدث خطأ أثناء الرد بالذكاء الاصطناعي.").catch(() => {});
        }
        return;
    }

    // الردود التلقائية
    const lowerContent = message.content.toLowerCase();
    if (lowerContent.includes("السلام عليكم")) {
        return message.reply("وعليكم السلام ورحمة الله وبركاته").catch(() => {});
    }

    // التحقق من البادئة (Prefix)
    if (!message.content.startsWith(config.prefix)) return;
    const args = message.content.slice(config.prefix.length).trim().split(/ +/);
    const commandName = args.shift().toLowerCase();

    console.log(`[CMD] ${config.prefix}${commandName} by ${message.author.tag}`);

    try {
        if (commandName === "play" || commandName === "p") {
            const voiceChannel = message.member?.voice?.channel;
            if (!voiceChannel) {
                return message.reply("❌ يجب أن تكون متواجداً في روم صوتي أولاً لتشغيل الموسيقى!");
            }
            const botVoiceChannel = message.guild.members.me?.voice?.channel;
            if (botVoiceChannel && botVoiceChannel.id !== voiceChannel.id) {
                return message.reply(`❌ البوت متواجد حالياً في روم صوتي آخر (<#${botVoiceChannel.id}>)!`);
            }
            const query = args.join(" ");
            if (!query) {
                return message.reply(`⚠️ يرجى كتابة اسم الأغنية أو الرابط بعد الأمر. مثال:\n\`${config.prefix}play سورة الكهف\``);
            }

            await distube.play(voiceChannel, query, {
                textChannel: message.channel,
                member: message.member,
            });
            message.reply(`🔍 **جاري البحث والتشغيل:** \`${query}\`...`).catch(() => {});
        } else if (commandName === "pause") {
            const queue = distube.getQueue(message.guildId);
            if (!queue) return message.reply("❌ لا توجد أي موسيقى قيد التشغيل حالياً!");
            if (queue.paused) return message.reply("⚠️ الموسيقى متوقفة مؤقتاً بالفعل!");
            queue.pause();
            message.reply(`⏸️ **تم إيقاف التشغيل مؤقتاً.** استخدم \`${config.prefix}resume\` للاستئناف.`).catch(() => {});
        } else if (commandName === "resume" || commandName === "unpause") {
            const queue = distube.getQueue(message.guildId);
            if (!queue) return message.reply("❌ لا توجد أي موسيقى قيد التشغيل حالياً!");
            if (!queue.paused) return message.reply("⚠️ الموسيقى قيد التشغيل بالفعل!");
            queue.resume();
            message.reply("▶️ **تم استئناف تشغيل الموسيقى بنجاح!**").catch(() => {});
        } else if (commandName === "skip" || commandName === "s") {
            const queue = distube.getQueue(message.guildId);
            if (!queue) return message.reply("❌ لا توجد أي موسيقى قيد التشغيل حالياً!");
            if (queue.songs.length <= 1 && !queue.autoplay) {
                await queue.stop();
                return message.reply("⏹️ **تم تخطي الأغنية وإيقاف التشغيل**.");
            }
            const song = await queue.skip();
            message.reply(`⏭️ **تم التخطي!** المقطع التالي: **${song.name}**`).catch(() => {});
        } else if (commandName === "stop" || commandName === "leave" || commandName === "dc") {
            const queue = distube.getQueue(message.guildId);
            if (!queue) return message.reply("❌ لا توجد أي موسيقى قيد التشغيل حالياً!");
            await queue.stop();
            message.reply("⏹️ **تم إيقاف الموسيقى ومسح قائمة الانتظار ومغادرة الروم.**").catch(() => {});
        } else if (commandName === "queue" || commandName === "q") {
            const queue = distube.getQueue(message.guildId);
            if (!queue || !queue.songs.length) return message.reply("❌ قائمة الانتظار فارغة حالياً!");
            message.reply({ embeds: [buildQueueEmbed(queue)] }).catch(() => {});
        } else if (commandName === "nowplaying" || commandName === "np") {
            const queue = distube.getQueue(message.guildId);
            if (!queue || !queue.songs.length) return message.reply("❌ لا توجد أي موسيقى قيد التشغيل حالياً!");
            message.reply({ embeds: [buildNowPlayingEmbed(queue)] }).catch(() => {});
        } else if (commandName === "volume" || commandName === "vol" || commandName === "v") {
            const queue = distube.getQueue(message.guildId);
            if (!queue) return message.reply("❌ لا توجد أي موسيقى قيد التشغيل حالياً!");
            if (!args[0]) return message.reply(`🔊 مستوى الصوت الحالي: **${queue.volume}%**`);
            const vol = parseInt(args[0], 10);
            if (isNaN(vol) || vol < 1 || vol > 100) return message.reply("⚠️ يرجى تحديد رقم صالح بين 1 و 100.");
            queue.setVolume(vol);
            message.reply(`🔊 تم ضبط الصوت إلى: **${vol}%**`).catch(() => {});
        } else if (commandName === "loop" || commandName === "repeat") {
            const queue = distube.getQueue(message.guildId);
            if (!queue) return message.reply("❌ لا توجد أي موسيقى قيد التشغيل حالياً!");
            let mode = (queue.repeatMode + 1) % 3;
            const arg = (args[0] || "").toLowerCase();
            if (arg === "song" || arg === "1") mode = 1;
            else if (arg === "queue" || arg === "2" || arg === "all") mode = 2;
            else if (arg === "off" || arg === "0") mode = 0;
            queue.setRepeatMode(mode);
            const modeText = mode === 2 ? "🔁 تكرار القائمة بالكامل" : mode === 1 ? "🔂 تكرار المقطع الحالي" : "❌ إيقاف التكرار";
            message.reply(`تم ضبط وضع التكرار إلى: **${modeText}**`).catch(() => {});
        } else if (commandName === "shuffle" || commandName === "sh") {
            const queue = distube.getQueue(message.guildId);
            if (!queue) return message.reply("❌ لا توجد أي موسيقى قيد التشغيل حالياً!");
            if (queue.songs.length <= 2) return message.reply("⚠️ يجب أن يتوفر على الأقل مقطعان في قائمة الانتظار لخلطهما!");
            queue.shuffle();
            message.reply("🔀 **تم خلط قائمة الانتظار عشوائياً بنجاح!**").catch(() => {});
        } else if (commandName === "help" || commandName === "h") {
            message.reply({ embeds: [buildHelpEmbed(config.prefix)] }).catch(() => {});
        } else if (commandName === "zikr") {
            const randomZikr = azkar[Math.floor(Math.random() * azkar.length)];
            const zikrEmbed = new EmbedBuilder().setColor("#0099ff").setDescription(`**${randomZikr}**`);
            message.reply({ embeds: [zikrEmbed] }).catch(() => {});
        } else if (commandName === "ping") {
            message.reply(`🏓 سرعة الاستجابة: **${client.ws.ping}ms**`).catch(() => {});
        }
    } catch (err) {
        console.error(`Error executing prefix command ${commandName}:`, err);
        message.reply("❌ حدث خطأ أثناء تنفيذ الأمر.").catch(() => {});
    }
});

// معالجة أخطاء العميل والاتصال
client.on("error", error => console.error("⚠️ Discord Client Error:", error));
client.on("warn", warning => console.warn("⚠️ Discord Client Warning:", warning));

// منع توقف البوت عند الأخطاء غير المتوقعة
process.on("unhandledRejection", reason => console.error("⚠️ Unhandled Rejection:", reason));
process.on("uncaughtException", error => console.error("⚠️ Uncaught Exception:", error?.stack || error));

// تسجيل الدخول
const token = (process.env.TOKEN || process.env.DISCORD_TOKEN || "").trim();
if (token) {
    console.log("📡 جاري تسجيل الدخول إلى ديسكورد...");
    client.login(token)
        .then(() => console.log("🔑 تم الاتصال بديسكورد بنجاح!"))
        .catch(err => console.error("❌ فشل تسجيل دخول البوت:", err));
} else {
    console.error("❌ لم يتم العثور على التوكن في البيئة!");
}
