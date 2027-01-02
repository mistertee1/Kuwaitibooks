// Independently written mini-lessons for the literary stream. Page numbers
// refer to the file, never to a presumed offset from the printed page.
import activities from "./activities.json" with { type: "json" };
const rows = [
  [
    11,
    "history",
    "التاريخ الإسلامي",
    "المجتمع العربي قبل الإسلام",
    [
      [
        "القبيلة",
        20,
        "كيف اختير شيخ القبيلة؟",
        "كانت القبيلة إطارًا ينظم حياة أفرادها ويربط بينهم بالنسب والتعاون. وكان اختيار الشيخ يتصل برجاحة رأيه وقدرته على معالجة ما يواجه الجماعة.",
        "عند اختلاف فردين تظهر قيمة الرأي السديد في تقريب وجهتي النظر وحفظ تماسك القبيلة.",
      ],
      [
        "التجارة",
        20,
        "ما علاقة موقع شبه الجزيرة بالتجارة؟",
        "نشط العرب في نقل السلع بين جنوب شبه الجزيرة وشمالها. وربطت طرق القوافل مراكز الإنتاج والأسواق، فأتاحت للعرب القيام بدور الوسيط التجاري.",
        "يمكن على خريطة تتبّع طريق يصل اليمن بالحجاز ثم يتجه نحو بلاد الشام. يبيّن المسار أهمية محطات التزوّد والتبادل.",
      ],
      [
        "رحلتا الشتاء والصيف",
        21,
        "لماذا اختلفت وجهة الرحلتين؟",
        "ارتبط الانتقال التجاري بظروف المناخ. فاتجهت القوافل في الشتاء إلى اليمن، وقصدت في الصيف بلاد الشام، واستفادت من اختلاف السلع في المنطقتين.",
        "يفيد وضع سهمين على الخريطة بلونين مختلفين في تمييز وجهة كل رحلة وفصلها.",
      ],
      [
        "الكرم",
        22,
        "كيف عبّر الشعر عن القيم الاجتماعية؟",
        "من القيم التي أبرزها الشعر العربي إكرام الضيف. وارتبط اسم حاتم الطائي بالكرم، فصارت أخباره وأشعاره وسيلة لفهم مكانة هذه الصفة في المجتمع.",
        "إشعال النار في الليل ليراها المسافر مثال على تحويل الترحيب بالضيف إلى فعل يساعده على معرفة الطريق.",
      ],
    ],
  ],
  [
    11,
    "mathLit",
    "الرياضيات الأدبية",
    "الجذور والتعابير الجذرية",
    [
      [
        "الجذر التربيعي",
        14,
        "كيف نتحقق من الجذر التربيعي؟",
        "الجذر التربيعي الرئيس لعدد غير سالب هو العدد غير السالب الذي يعطي ذلك العدد عند ضربه في نفسه. ويمكن التحقق من طول ضلع مربع معلوم المساحة بهذه العلاقة.",
        "مساحة مربع ٦٤ مترًا مربعًا، وطول ضلعه ٨ أمتار لأن حاصل ضرب ٨ في ٨ يساوي ٦٤.",
      ],
      [
        "الجذر التكعيبي",
        15,
        "هل يمكن أن يكون الجذر التكعيبي سالبًا؟",
        "يُبحث عن عدد يعطي المقدار الأصلي عند رفعه للقوة الثالثة. وتبقى إشارة العدد السالب سالبة عند تكعيبه، لذلك يمكن إيجاد جذر تكعيبي حقيقي لعدد سالب.",
        "الجذر التكعيبي لسالب ٢٧ هو سالب ٣. نتحقق بضرب سالب ٣ في نفسه ثلاث مرات بوصفه ثلاثة عوامل.",
      ],
      [
        "التبسيط",
        17,
        "كيف نخرج عاملًا من تحت الجذر؟",
        "نفكك العدد الواقع تحت الجذر التربيعي إلى حاصل ضرب يضم مربعًا كاملًا، ثم نستبدل جذر المربع بالعدد الموجب الموافق له، ونُبقي العامل الآخر تحت الجذر.",
        "بتحليل ٢٠ إلى ٤ في ٥ يصبح جذر ٢٠ مساويًا لضعف جذر ٥. ويمكن التحقق بتربيع الناتج.",
      ],
      [
        "الجذور المتشابهة",
        17,
        "متى يمكن جمع المعاملات؟",
        "تتشابه الحدود الجذرية إذا اتفقت في دليل الجذر والمقدار الواقع تحته بعد التبسيط. عندئذ نجمع المعاملات مع إبقاء العامل الجذري المشترك.",
        "عند جمع جذر ٥ وجذر ٢٠، نستبدل الثاني بضعف جذر ٥. الناتج ثلاثة أمثال جذر ٥، ولا يجوز جمع ما تحت الجذرين مباشرة.",
      ],
    ],
  ],
  [
    11,
    "geography",
    "مبادئ الجغرافيا والاقتصاد",
    "الخريطة ومصادر المعلومات الجغرافية",
    [
      [
        "الإنسان والبيئة",
        29,
        "ماذا يدرس الجغرافي؟",
        "يدرس الجغرافي المكان وما يربط الإنسان ببيئته من علاقات. وهو يجمع بين وصف توزيع الظواهر ومحاولة تفسير تركزها في أماكن معينة.",
        "تبدأ دراسة توزيع السكان بتحديد مواضع التجمعات، ثم نقارن مواقعها بموارد المياه وطرق النقل.",
      ],
      [
        "تمثيل المكان",
        39,
        "كيف تعرض الخريطة مساحة واسعة؟",
        "تمثّل الخريطة سطح الأرض أو جزءًا منه على سطح مستوٍ بعد تصغير الأبعاد وفق مقياس معلوم. ويبيّن مفتاحها معنى العلامات والألوان المستعملة.",
        "قد يرمز خط على الخريطة إلى طريق أو مجرى مائي. قراءة المفتاح تسبق تفسير الخط.",
      ],
      [
        "مقياس الرسم",
        39,
        "كيف نحول طولًا مرسومًا إلى مسافة؟",
        "يحدد مقياس الرسم العلاقة بين المسافة على الورقة وما يقابلها على الأرض. ويجب توحيد الوحدات عند العمل بمقياس عددي.",
        "إذا كان كل سنتيمتر يمثل كيلومترين، فإن المسافة المرسومة بطول ثلاثة سنتيمترات تعادل ستة كيلومترات.",
      ],
      [
        "البيانات السكانية",
        42,
        "كيف نعرف عدد سكان منطقة؟",
        "يوفر التعداد بيانات عن السكان في وقت محدد، بينما تسجّل الإحصاءات الحيوية أحداثًا مثل المواليد والوفيات. ويختلف السؤال الذي يجيب عنه كل مصدر.",
        "نستخدم بيانات تعداد واحد للمقارنة بين منطقتين في العام نفسه، ونراجع السجلات الحيوية لدراسة تغير عدد المواليد.",
      ],
    ],
  ],
  [
    11,
    "psychology",
    "علم النفس وعلم الاجتماع",
    "دراسة السلوك والدافعية",
    [
      [
        "موضوع علم النفس",
        25,
        "ما الفرق بين السلوك والعملية العقلية؟",
        "يبحث علم النفس في السلوك والعمليات العقلية بأساليب علمية. يمكن ملاحظة فعل مثل كتابة الإجابة، أما تذكّر المعلومة فنستدل عليه من أداء الشخص وما يصفه.",
        "يستطيع الملاحظ تسجيل عدد الإجابات الصحيحة وزمن الاستجابة، ثم يفسرها في ضوء ظروف الموقف.",
      ],
      [
        "فروع علم النفس",
        25,
        "لماذا تتنوع فروع علم النفس؟",
        "يتناول علم النفس العام عمليات مثل الإدراك والتعلم، ويبحث علم النفس الاجتماعي أثر الجماعة في الفرد. ويدرس علم النفس الفسيولوجي صلة وظائف الجسم بالسلوك.",
        "السؤال عن أثر زملاء الصف في مشاركة الطالب يختلف عن السؤال عن دور الجهاز العصبي في الاستجابة.",
      ],
      [
        "الحاجة والدافع والباعث",
        37,
        "كيف ترتبط الحاجة بالسلوك؟",
        "تشير الحاجة إلى نقص يعيشه الفرد. وقد ينشأ عنها دافع يوجّه السلوك نحو غاية، بينما يمثل الباعث شيئًا في البيئة يجذب الفرد إلى تحقيقها.",
        "عندما يعطش إنسان، تظهر الحاجة إلى الماء ويتجه للبحث عنه. وقد يدفعه مشهد كوب ماء أمامه إلى التقدم نحوه.",
      ],
      [
        "التعزيز",
        38,
        "كيف تؤثر نتائج الفعل في تكراره؟",
        "يفسر الاتجاه السلوكي بعض صور الدافعية في ضوء نتائج السلوك. ويعرف أثر التعزيز من زيادة احتمال تكرار السلوك في المواقف المشابهة.",
        "إذا ازداد انتظام الطالب في المشاركة بعد تلقيه تشجيعًا محددًا على إجاباته، أمكن بحث أثر التشجيع في تكرار المشاركة.",
      ],
    ],
  ],
  [
    12,
    "history",
    "تاريخ العالم الحديث والمعاصر",
    "عوامل النهضة الأوروبية",
    [
      [
        "أحوال أوروبا",
        17,
        "ما الظروف التي سبقت النهضة؟",
        "شهدت أوروبا في العصور الوسطى نظامًا إقطاعيًا تفاوتت فيه الحقوق والواجبات. وصاحب ذلك تنافس على السلطة بين البابوية والإمبراطورية، وتقييد لبعض مجالات التفكير.",
        "تساعد المقارنة بين وضع الفلاح المرتبط بالأرض ومكانة مالكها على تفسير التفاوت الاجتماعي.",
      ],
      [
        "إيطاليا",
        18,
        "لماذا برزت المدن الإيطالية؟",
        "استفادت المدن الإيطالية من موقعها على البحر المتوسط ومن تراث الحضارة الرومانية. وأسهم نشاطها التجاري وتشجيع الأدباء والفنانين في نمو الحياة الثقافية.",
        "أتاح اتصال التجار بالموانئ انتقال الكتب والأفكار مع البضائع، وساعدت موارد المدن في تمويل الأعمال الفنية.",
      ],
      [
        "الاتصال الحضاري",
        19,
        "ما الذي تكشفه خريطة المتوسط؟",
        "يظهر من موقع إيطاليا قربها من مراكز الحضارة اليونانية وصلتها بالعالم العربي الإسلامي. وأتاح الاتصال بين ضفتي المتوسط الاطلاع على معارف وتجارب متعددة.",
        "يساعد تعيين إيطاليا واليونان على الخريطة على تفسير دور البحر في التواصل بين الموانئ.",
      ],
      [
        "انتقال المعرفة",
        20,
        "من أين انتقلت المعارف إلى أوروبا؟",
        "كانت الأندلس وصقلية من معابر التواصل الثقافي مع أوروبا، كما نشأت صلات مع الشام ومصر. وأتاح الاحتكاك والترجمة انتقال معارف علمية وفكرية.",
        "يعبر الكتاب حدود اللغة حين يُترجم، ثم يتمكن قرّاء جدد من دراسة ما فيه ومناقشته والبناء عليه.",
      ],
    ],
  ],
  [
    12,
    "philosophy",
    "الفلسفة",
    "التفكير الفلسفي ومصادر المعرفة",
    [
      [
        "محبة الحكمة",
        18,
        "ما المقصود بالفلسفة؟",
        "ترتبط الفلسفة بمحبة الحكمة والسعي العقلي المنظم إلى معرفة الحقيقة. ويبدأ التفلسف عندما نحول ما نألفه إلى سؤال ونطلب أسبابًا لرأينا.",
        "إذا وصفنا قرارًا بأنه عادل أمكن أن نسأل عن معيار العدالة، ثم نختبر المعيار على قرار آخر.",
      ],
      [
        "التأمل والحياة",
        18,
        "كيف نفهم قصة طاليس؟",
        "تصور حكاية طاليس انشغال الفيلسوف بتأمل النجوم حتى سقط في حفرة. وتفتح الحكاية نقاشًا حول نظرة الناس إلى التأمل وصلته بالحياة اليومية.",
        "يبدو النظر إلى السماء بعيدًا عن الطريق تحت القدمين، لكنه قد يساعد على فهم ما يهتدي به الملاح في البحر.",
      ],
      [
        "الشك المنهجي",
        27,
        "متى يكون الشك طريقًا إلى المعرفة؟",
        "الشك المنهجي خطوة مؤقتة لفحص ما نقبله من أفكار. يطلب الباحث مبررًا للحكم ويؤجل قبوله حتى يتضح له ما يسنده.",
        "عند تعارض روايتين لواقعة، يمكن تعليق الحكم وفحص الأدلة بدل اختيار إحداهما لمجرد أنها وصلت أولًا.",
      ],
      [
        "العقل والتجربة",
        29,
        "كيف نختبر حكمًا عن الواقع؟",
        "يوفّر الإدراك الحسي مادة عن الواقع، ويحلل العقل ما نلاحظه ويبحث في العلاقات بينه. ولا تكفي ملاحظة حالة واحدة لتعميم حكم على جميع الحالات.",
        "عند القول إن أسلوبًا يحسّن التعلم نحتاج إلى توضيح معنى التحسن، ثم جمع ملاحظات تسمح بمقارنة الأداء.",
      ],
    ],
  ],
  [
    12,
    "geography",
    "الجغرافيا",
    "الإنسان والنظام البيئي",
    [
      [
        "البيئة",
        3,
        "كيف يتصل الإنسان بالبيئة؟",
        "تمثل البيئة الإطار الذي يعيش فيه الإنسان ويزاول أنشطته ويحصل منه على مقومات حياته. وتؤثر الأنشطة التي يختارها بدورها في الموارد المحيطة به.",
        "تحتاج الزراعة إلى التربة والمياه. وقد يؤدي الإفراط في الري إلى هدر الماء وتغير خصائص التربة.",
      ],
      [
        "العناصر المنتجة",
        4,
        "من أين يبدأ الغذاء في النظام البيئي؟",
        "تستعمل النباتات الخضراء ضوء الشمس لصنع غذائها فتُعد من المنتجات. وتحصل الحيوانات المستهلكة على غذائها من كائنات أخرى، ولذلك ترتبط المجموعتان في النظام نفسه.",
        "في مرعى تأكل فيه الأغنام العشب، يمثل العشب المنتج وتمثل الأغنام المستهلك الذي يعتمد عليه.",
      ],
      [
        "المحللات",
        4,
        "ماذا يحدث للبقايا العضوية؟",
        "تسهم أنواع من البكتيريا والفطريات في تفكيك البقايا العضوية. وبهذا تعود عناصر إلى البيئة وتتاح للنباتات من جديد، فتتصل نهاية دورة بحياة كائنات أخرى.",
        "الأوراق التي تتساقط على الأرض لا تختفي دفعة واحدة، بل تتغير بمرور الوقت بفعل التحلل.",
      ],
      [
        "الوعي البيئي",
        7,
        "كيف نطبّق الوعي البيئي في المدرسة؟",
        "تزداد فاعلية التوعية عندما ترتبط بمشاركة السكان في معالجة مشكلة محلية. ويمكن للعمل التطوعي أن يجمع بين تعريف المشكلة وتغيير السلوك الذي يسببها.",
        "يمكن لفصل دراسي جمع الورق المستعمل في صندوق مخصص ومقارنة الكمية أسبوعيًا قبل الحكم على أثر الحملة.",
      ],
    ],
  ],
  [
    12,
    "statistics",
    "الإحصاء",
    "الارتباط وقراءة مخطط الانتشار",
    [
      [
        "معامل الارتباط",
        13,
        "ما الذي يقيسه معامل الارتباط الخطي؟",
        "يلخص معامل الارتباط الخطي اتجاه العلاقة الخطية بين متغيرين وقوتها. وتتراوح قيمته بين سالب واحد وموجب واحد، فلا تقبل قيمة تتجاوز هذين الحدين.",
        "إذا أعطت عملية حسابية قيمة تساوي ١٫٢، وجب فحص البيانات والخطوات لأن الناتج خارج المجال الممكن.",
      ],
      [
        "الاتجاه والقوة",
        14,
        "هل تعني الإشارة السالبة ارتباطًا ضعيفًا؟",
        "تصف الإشارة اتجاه الارتباط، وتبيّن القيمة المطلقة قوته الخطية. وكلما اقترب المقدار من الواحد كان الارتباط الخطي أقوى بغض النظر عن الإشارة.",
        "ارتباط مقداره سالب ٠٫٩ أقوى خطيًا من ارتباط مقداره موجب ٠٫٤، مع اختلاف اتجاه العلاقتين.",
      ],
      [
        "مخطط الانتشار",
        15,
        "كيف نقرأ أزواج البيانات؟",
        "تمثل كل نقطة زوجًا من القيم للمشاهدة نفسها، بحيث يقرأ أحد المتغيرين أفقيًا والآخر رأسيًا. ويشير تركز النقاط حول خط صاعد إلى ارتباط خطي موجب.",
        "يمكن تمثيل ساعات المراجعة والدرجة لكل طالب بنقطة واحدة، ثم ملاحظة النمط العام دون استنتاج علاقة سببية من الرسم وحده.",
      ],
      [
        "القيم الشاذة",
        22,
        "لماذا نفحص الرسم قبل تفسير المعامل؟",
        "قد تغيّر نقطة بعيدة عن بقية النقاط قيمة معامل الارتباط واتجاه تفسيره. لذلك نتحقق من صحة تسجيلها ونبحث عن سبب اختلافها قبل اتخاذ قرار بشأنها.",
        "إذا سُجل زمن بالدقائق وسط أزمنة بالساعات ظهرت قيمة غير متسقة. نوحّد الوحدات ونعيد الحساب للمقارنة.",
      ],
    ],
  ],
  [
    11,
    "french",
    "اللغة الفرنسية",
    "Une rencontre et la famille",
    [
      [
        "Les parents",
        30,
        "Comment présenter ses parents ?",
        "Pour présenter sa famille, on peut commencer par les parents. On emploie « mon » devant le nom masculin père et « ma » devant le nom féminin mère.",
        "Voici mon père et ma mère. Mon père aime le sport et ma mère aime la lecture.",
      ],
      [
        "Les enfants",
        30,
        "Comment expliquer les liens dans une famille ?",
        "Un garçon est le fils de ses parents et le frère de sa sœur. Pour choisir le bon mot, il faut savoir de qui on parle et à qui on s’adresse.",
        "Dans cet exemple, Lina est la sœur de Sami. Sami est le frère de Lina. Ils sont les enfants de la même famille.",
      ],
      [
        "La nationalité",
        39,
        "Comment accorder un adjectif de nationalité ?",
        "Quand on présente un ami ou une amie, on accorde l’adjectif de nationalité avec la personne. Au féminin, la forme écrite peut changer.",
        "Mon ami est français. Mon amie est française. La dernière consonne se prononce dans la forme féminine de cet exemple.",
      ],
      [
        "Les langues",
        41,
        "Comment parler des langues et du lieu de résidence ?",
        "Le verbe parler permet de nommer une langue. Le verbe habiter donne une information sur le lieu de résidence. On peut utiliser les deux dans une présentation.",
        "J’habite au Koweït. Je parle arabe et j’apprends le français. Et toi, où habites-tu ?",
      ],
    ],
  ],
  [
    12,
    "french",
    "اللغة الفرنسية",
    "Des souvenirs et des voyages",
    [
      [
        "Faire connaissance",
        22,
        "Comment engager une conversation ?",
        "Pour commencer un échange, on salue la personne avant de demander son prénom. Une deuxième question permet de découvrir son âge ou ses goûts.",
        "Bonjour, comment tu t’appelles ? Je m’appelle Nora. J’aime les voyages. Et toi, quel sport préfères-tu ?",
      ],
      [
        "Préparer le départ",
        24,
        "Quelles informations faut-il pour réserver ?",
        "Avant de réserver un voyage, on choisit la destination, le moyen de transport et la date du départ. Un billet aller-retour comprend aussi le trajet de retour.",
        "Je voudrais un billet aller-retour pour Paris. Je pars mardi matin et je rentre dans une semaine.",
      ],
      [
        "Raconter un souvenir",
        29,
        "Comment raconter une action passée ?",
        "Pour raconter une action terminée, on peut employer le passé composé. Avec le verbe préparer, on utilise avoir au présent puis le participe passé préparé.",
        "Hier, nous avons préparé nos valises. Ensuite, nous avons vérifié les billets avant de quitter la maison.",
      ],
      [
        "Raconter une arrivée",
        31,
        "Comment accorder le participe passé avec être ?",
        "Au passé composé, le verbe arriver se construit avec être. Le participe passé s’accorde alors en genre et en nombre avec le sujet.",
        "Lina est arrivée le matin. Ses amies sont arrivées le soir. La deuxième phrase parle de plusieurs personnes.",
      ],
    ],
  ],
];
export const literary = rows.map(([grade, id, name, topic, units]) => ({
  grade,
  id,
  name,
  track: "literary",
  links: [],
  topics: [[topic, [], units.map(([title]) => [title, false])]],
  units,
  origin:
    ["statistics", "geography"].includes(id) && grade === 12 ? "memo" : "book",
}));
const englishTitles = {
  english7: { 1: [null, "Heritage and Traditions", null, "Effort and Values"] },
  english8: {
    0: [
      null,
      "Kuwait Then and Now",
      "Inventions and Smart Devices",
      "Health and Sleep",
      "My Dream Job",
      "Linking Words and Punctuation",
    ],
    1: [
      "Kuwait and Smart Applications",
      "Innovation and Creativity",
      "Health",
      "Careers",
      "Using a Word Bank",
      "Meaning in Context",
    ],
    3: [
      "Titles and Author Purpose",
      "Words and Pronouns",
      "Finding Details",
      "Evidence from the Text",
      "Drawing Inferences",
    ],
  },
  english10: {
    0: [
      null,
      null,
      null,
      null,
      null,
      "Translation into Arabic",
      "Translation into English",
    ],
  },
};
export function directory(base) {
  const list = base.map((s) => {
    const labels = englishTitles[s.id + s.grade];
    if (labels)
      s = {
        ...s,
        topics: s.topics.map(([title, v, axes], j) => [
          title,
          v,
          axes.map(([name, held], i) => [labels[j]?.[i] || name, held]),
        ]),
      };
    const lesson = activities[s.id + s.grade];
    if (!lesson) return s;
    const [title, page, passage] = lesson;
    return {
      ...s,
      activity: { title, page, passage },
      topics: [...s.topics, [title, [], [[title, false]]]],
    };
  });
  return [...list, ...literary].sort((a, b) => a.grade - b.grade);
}
export function literaryAxes(s, t, which) {
  if (s.topics[0] !== t) return [];
  return s.units.flatMap(([name, page, question, explanation, example], i) =>
    (which === "" || String(i) === which) && !t[2][i][1]
      ? [{ name, i, page, question, lines: [explanation, example] }]
      : [],
  );
}
export function literaryDraft({
  s,
  t,
  axes,
  kind,
  count,
  focus,
  variant,
  notes,
  sources,
}) {
  const fr = s.id === "french",
    project = kind === "project",
    research = kind === "research",
    multi = count >= 2 && axes.length > 1;
  const head = axes.length === 1 ? axes[0].name : t[0];
  const pages = [[]],
    first = pages[0];
  const refs = axes
    .map((a) => a.page)
    .filter((n, i, v) => v.indexOf(n) === i)
    .join(fr ? ", " : "، ");
  const source = fr
    ? "Kuwaiti Books, Français, classe " +
      s.grade +
      ", premier semestre, « " +
      t[0] +
      " », PDF p. " +
      refs +
      "."
    : "كويتي بوكس، " +
      (s.origin === "book" ? "كتاب " : "مذكرة ") +
      s.name +
      "، الصف " +
      s.grade +
      " الأدبي، الفصل الأول، «" +
      t[0] +
      "»، صفحات الملف " +
      refs +
      ".";
  const heading = project
    ? fr
      ? "Objectif et matériel"
      : "الهدف والأدوات"
    : research
      ? fr
        ? "Question de recherche"
        : "سؤال البحث"
      : fr
        ? "Point de départ"
        : "سؤال الدرس";
  const ask =
    axes.length === 1
      ? axes[0].question
      : fr
        ? "Comment utiliser le vocabulaire de « " +
          head +
          " » dans un échange ?"
        : "كيف تتضح فكرة «" +
          head +
          "» من خلال " +
          axes[0].name +
          " و" +
          axes.at(-1).name +
          "؟";
  const aim = fr
    ? "Je prépare des cartes sur « " +
      head +
      " » avec du papier et des feutres."
    : "أصمّم بطاقات عن «" + head + "» باستخدام أوراق مقوّاة وأقلام ملوّنة.";
  first.push([heading, project ? aim : ask]);
  const body = [],
    applied = focus === "practice" || variant === 2,
    qa = focus === "questions";
  for (const [j, a] of axes.entries()) {
    if (multi && j === Math.ceil(axes.length / 2)) pages.push([]);
    let [line, example] = a.lines;
    const includeBoth = multi || axes.length === 1;
    const section = [
      qa ? a.question : a.name,
      (variant === 1 ? "• " : "") +
        (applied ? example : line) +
        (includeBoth ? " " + (applied ? line : example) : ""),
    ];
    pages.at(-1).push(section);
    body.push(section);
  }
  const last = pages.at(-1);
  if (project)
    last.push([
      fr ? "Réalisation" : "خطوات التنفيذ",
      fr
        ? "J’écris une question au recto et une réponse au verso. Je mélange les cartes pour jouer les deux rôles avec un camarade."
        : "أكتب السؤال على وجه البطاقة والشرح على ظهرها. أبدأ بسؤال «" +
          axes[0].question +
          "» ثم أختبر مطابقة الإجابة قبل قلب البطاقة.",
    ]);
  if (notes) last.push([fr ? "Mes notes" : "ملاحظاتي", notes]);
  const ending = axes.at(-1);
  last.push([
    fr ? "Conclusion" : "الخاتمة",
    project
      ? fr
        ? "Les cartes permettent de vérifier si la réponse correspond à la question."
        : "تتيح البطاقات اختبار الفهم باسترجاع الفكرة أولًا ثم مقارنة الإجابة بالشرح."
      : multi || axes.length === 1
        ? fr
          ? "Pour réutiliser ces expressions, je change les personnes et les lieux en gardant les accords et les formes verbales."
          : "أستطيع التحقق من فهم «" +
            ending.name +
            "» بالإجابة عن سؤال «" +
            ending.question +
            "» وبيان سبب اختياري للمثال."
        : applied
          ? ending.lines[0]
          : ending.lines[1],
  ]);
  last.push([
    fr ? "Références" : "المراجع",
    source + (sources ? "\n" + sources : ""),
  ]);
  return {
    source,
    figure: s.id === "statistics" ? "scatter" : undefined,
    blocks: pages.flat(),
    pageGroups: pages,
    topic: t[0],
    labels: axes.slice(0, 3).map((x) => x.name),
    count,
    optional: body,
    axis: axes.map((a) => a.i),
  };
}
