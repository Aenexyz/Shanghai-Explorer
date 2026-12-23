/**
 * Small talk with people on the street. Every line is [pinyin, characters, English].
 * A topic is one question from them, two answers for the player, and what they say to each answer.
 */
const t = (say, a, ra, b, rb) => ({ say, options: [{ line: a, reply: ra }, { line: b, reply: rb }] });

export const GREETINGS = [
  t(['Nǐ hǎo! Nǐ shì lái lǚyóu de ma?', '你好！你是来旅游的吗？', 'Hello! Are you here on holiday?'],
    ['Shì de, dì yī cì lái.', '是的，第一次来。', "Yes, it's my first time."], ['Huānyíng lái Shànghǎi!', '欢迎来上海！', 'Welcome to Shanghai!'],
    ['Bú shì, wǒ zhù zài zhèlǐ.', '不是，我住在这里。', 'No, I live here.'], ['Nà wǒmen shì línjū!', '那我们是邻居！', "Then we're neighbours!"]),
  t(['Nǐ hǎo! Jīntiān zěnmeyàng?', '你好！今天怎么样？', "Hello! How's your day?"],
    ['Hěn hǎo, xièxie!', '很好，谢谢！', 'Very good, thank you!'], ['Nà jiù hǎo!', '那就好！', 'Glad to hear it!'],
    ['Yǒudiǎn lèi.', '有点累。', "I'm a little tired."], ['Nà xiūxi yíxià ba.', '那休息一下吧。', 'Then take a little rest.']),
  t(['Nǐ hǎo! Nǐ huì shuō Zhōngwén ma?', '你好！你会说中文吗？', 'Hello! Do you speak Chinese?'],
    ['Huì yìdiǎn.', '会一点。', 'A little.'], ['Nǐ shuō de hěn hǎo!', '你说得很好！', 'You speak very well!'],
    ['Bú tài huì.', '不太会。', 'Not really.'], ['Méi guānxi, mànmàn xué!', '没关系，慢慢学！', "That's all right, take your time learning!"]),
];

/** Said only early or late in the day. */
export const TIMED = [
  { from: 5, to: 10, topic: t(['Zǎoshang hǎo! Chī zǎofàn le ma?', '早上好！吃早饭了吗？', 'Good morning! Have you had breakfast?'],
    ['Chī le, hěn hǎochī!', '吃了，很好吃！', 'Yes, it was delicious!'], ['Zǎofàn hěn zhòngyào!', '早饭很重要！', 'Breakfast is important!'],
    ['Hái méiyǒu.', '还没有。', 'Not yet.'], ['Qù chī jiānbing ba!', '去吃煎饼吧！', 'Go and get a savoury pancake!']) },
  { from: 18, to: 29, topic: t(['Wǎnshang hǎo! Yèjǐng zhēn měi, duì ba?', '晚上好！夜景真美，对吧？', 'Good evening! The night view is beautiful, right?'],
    ['Duì, tài měi le!', '对，太美了！', "Yes, it's gorgeous!"], ['Kuài pāi zhāng zhào ba!', '快拍张照吧！', 'Quick, take a photo!'],
    ['Wǒ yào huí jiā le.', '我要回家了。', "I'm heading home."], ['Lùshang xiǎoxīn!', '路上小心！', 'Take care on the way!']) },
];
export const timed = (hour) => TIMED.find(({ from, to }) => (hour >= from && hour < to) || hour + 24 < to)?.topic;

export const TOPICS = [
  t(['Jīntiān tiānqì zhēn hǎo, duì ba?', '今天天气真好，对吧？', 'Lovely weather today, right?'],
    ['Duì a, hěn shūfu!', '对啊，很舒服！', 'Yes, it feels great!'], ['Zuì shìhé sànbù le.', '最适合散步了。', 'Perfect for a walk.'],
    ['Wǒ juéde yǒudiǎn rè.', '我觉得有点热。', "I think it's a bit hot."], ['Nà duō hē shuǐ!', '那多喝水！', 'Then drink plenty of water!']),
  t(['Nǐ chī fàn le ma?', '你吃饭了吗？', 'Have you eaten?'],
    ['Chī le, xièxie.', '吃了，谢谢。', 'I have, thank you.'], ['Chī bǎo le jiù hǎo!', '吃饱了就好！', "Good, as long as you're full!"],
    ['Hái méi ne.', '还没呢。', 'Not yet.'], ['Kuài qù chī xiǎolóngbāo ba!', '快去吃小笼包吧！', 'Go and have some soup dumplings!']),
  t(['Nǐ xǐhuan Shànghǎi ma?', '你喜欢上海吗？', 'Do you like Shanghai?'],
    ['Fēicháng xǐhuan!', '非常喜欢！', 'I love it!'], ['Wǒ yě shì!', '我也是！', 'Me too!'],
    ['Wǒ hái zài shìyìng.', '我还在适应。', "I'm still getting used to it."], ['Zhù jiǔ le jiù xǐhuan le.', '住久了就喜欢了。', "Stay a while and you'll like it."]),
  t(['Nǐ xiǎng hē chá háishi kāfēi?', '你想喝茶还是咖啡？', 'Would you rather have tea or coffee?'],
    ['Wǒ xiǎng hē chá.', '我想喝茶。', "I'd like tea."], ['Lóngjǐng chá zuì xiāng le.', '龙井茶最香了。', 'Longjing tea smells the best.'],
    ['Wǒ xiǎng hē kāfēi.', '我想喝咖啡。', "I'd like coffee."], ['Shànghǎi yǒu hěn duō kāfēiguǎn.', '上海有很多咖啡馆。', 'Shanghai has lots of cafés.']),
  t(['Qí chē hǎo háishi zuò dìtiě hǎo?', '骑车好还是坐地铁好？', 'Which is better, cycling or the metro?'],
    ['Qí chē hǎo.', '骑车好。', 'Cycling.'], ['Duì, hái néng duànliàn shēntǐ.', '对，还能锻炼身体。', "Right, and it's good exercise."],
    ['Dìtiě gèng kuài.', '地铁更快。', 'The metro is faster.'], ['Shì a, jiùshì rén tài duō.', '是啊，就是人太多。', "True, it's just so crowded."]),
  t(['Nǐ qùguo Wàitān ma?', '你去过外滩吗？', 'Have you been to the Bund?'],
    ['Qùguo, hěn piàoliang!', '去过，很漂亮！', "I have, it's beautiful!"], ['Wǎnshang gèng piàoliang.', '晚上更漂亮。', "It's even prettier at night."],
    ['Hái méi qùguo.', '还没去过。', 'Not yet.'], ['Nà yídìng yào qù kànkan!', '那一定要去看看！', 'Then you must go and see it!']),
  t(['Nǐ yǒu chǒngwù ma?', '你有宠物吗？', 'Do you have a pet?'],
    ['Yǒu, yì zhī māo.', '有，一只猫。', 'Yes, a cat.'], ['Zhēn kě’ài!', '真可爱！', 'How cute!'],
    ['Méiyǒu.', '没有。', "No, I don't."], ['Wǒ jiā yǒu liǎng zhī gǒu!', '我家有两只狗！', 'I have two dogs at home!']),
  t(['Zhōumò nǐ xǐhuan zuò shénme?', '周末你喜欢做什么？', 'What do you like to do at weekends?'],
    ['Wǒ xǐhuan guàngjiē.', '我喜欢逛街。', 'I like going shopping.'], ['Nánjīng Lù zuì rènao!', '南京路最热闹！', 'Nanjing Road is the liveliest!'],
    ['Wǒ xǐhuan zài jiā xiūxi.', '我喜欢在家休息。', 'I like resting at home.'], ['Zài jiā yě hěn shūfu.', '在家也很舒服。', 'Home is comfortable too.']),
  t(['Nǐ néng chī là ma?', '你能吃辣吗？', 'Can you eat spicy food?'],
    ['Néng, yuè là yuè hǎo!', '能，越辣越好！', 'Yes, the spicier the better!'], ['Zhēn lìhai!', '真厉害！', 'Impressive!'],
    ['Bù néng, tài là le.', '不能，太辣了。', "No, it's too hot for me."], ['Shànghǎi cài yǒudiǎn tián.', '上海菜有点甜。', 'Shanghai food is a little sweet.']),
  t(['Nǐ zuò shénme gōngzuò?', '你做什么工作？', 'What do you do?'],
    ['Wǒ shì xuésheng.', '我是学生。', "I'm a student."], ['Hǎohǎo xuéxí, jiāyóu!', '好好学习，加油！', 'Study hard, you can do it!'],
    ['Wǒ shì sījī.', '我是司机。', "I'm a driver."], ['Xīnkǔ le!', '辛苦了！', 'You work hard!']),
  t(['Néng bāng wǒ pāi zhāng zhào ma?', '能帮我拍张照吗？', 'Could you take a photo of me?'],
    ['Dāngrán kěyǐ!', '当然可以！', 'Of course!'], ['Xièxie! Pāi de zhēn hǎo!', '谢谢！拍得真好！', 'Thank you! What a good photo!'],
    ['Duìbuqǐ, wǒ gǎn shíjiān.', '对不起，我赶时间。', "Sorry, I'm in a hurry."], ['Méi shì, nǐ máng ba.', '没事，你忙吧。', 'No problem, go ahead.']),
  t(['Qǐngwèn, dìtiězhàn zài nǎlǐ?', '请问，地铁站在哪里？', 'Excuse me, where is the metro station?'],
    ['Jiù zài qiánmiàn.', '就在前面。', "It's just ahead."], ['Tài hǎo le, xièxie nǐ!', '太好了，谢谢你！', 'Great, thank you!'],
    ['Wǒ yě bù zhīdào.', '我也不知道。', "I don't know either."], ['Méi guānxi, wǒ wèn biérén.', '没关系，我问别人。', "That's fine, I'll ask someone else."]),
];

export const GOODBYES = [
  ['Hěn gāoxìng rènshi nǐ! Zàijiàn!', '很高兴认识你！再见！', 'Nice to meet you! Goodbye!'],
  ['Wǒ xiān zǒu le, xiàcì jiàn!', '我先走了，下次见！', "I'm off now, see you next time!"],
  ['Zhù nǐ wán de kāixīn!', '祝你玩得开心！', 'Have a great time!'],
];
export const LEFT = [['Zàijiàn!', '再见！', 'Goodbye!'], ['Mànzǒu!', '慢走！', 'Take care!']];

export const LOCALS = [
  { py: 'Zhōu bóbo', en: 'Uncle Zhou', voice: [0.7, 0.9], look: { style: 'short', HAIR: '#8d8a86', JACKET: '#4c5a73', TRIM: '#3d495e', TROUSER: '#3a3632', SHOE: '#2b2523', SHIRT: '#e7e2d6', SKIN: '#e2ab84' } },
  { py: 'Lín jiě', en: 'Sister Lin', voice: [1.25, 1], look: { style: 'long', HAIR: '#1f1817', JACKET: '#5ba199', TRIM: '#46837c', TROUSER: '#ece6da', SHOE: '#8a5a3c', SHIRT: '#ffffff' } },
  { py: 'Xiǎo Wú', en: 'Xiao Wu', voice: [0.95, 1.08], look: { style: 'cap', HAIR: '#201a18', HAT: '#33373d', JACKET: '#8a9a4a', TRIM: '#6f7d3a', TROUSER: '#2f3338', SHOE: '#d9d6cf', SHIRT: '#22262b' } },
  { py: 'Huáng āyí', en: 'Auntie Huang', voice: [1.1, 0.95], look: { style: 'bun', HAIR: '#4a3a34', HAT: '#c78a2c', JACKET: '#c78a2c', TRIM: '#a87222', TROUSER: '#4a3b46', SHOE: '#33292b', SHIRT: '#f6ead2' } },
  { py: 'Ā Jié', en: 'Ah Jie', voice: [0.85, 1.1], look: { style: 'glasses', HAIR: '#171313', JACKET: '#33475b', TRIM: '#93a7b8', TROUSER: '#8b7a61', SHOE: '#f0eee9', SHIRT: '#dfe8ee' } },
  { py: 'Lìli', en: 'Lili', voice: [1.4, 1.05], look: { style: 'long', HAIR: '#5a3526', JACKET: '#a98bc4', TRIM: '#8c6fa8', TROUSER: '#38507a', SHOE: '#ffffff', SHIRT: '#fdf3f8' } },
  { py: 'Mǎ yéye', en: 'Grandpa Ma', voice: [0.6, 0.8], look: { style: 'cap', HAIR: '#e2e0db', HAT: '#7b6a55', JACKET: '#7b4f3e', TRIM: '#633e31', TROUSER: '#3c4147', SHOE: '#26221f', SHIRT: '#e9e2d3', SKIN: '#dba67f' } },
];
