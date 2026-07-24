<!-- ============================================================
     ЛУННА КОТВА — логика на премиум модула
     Ред на файла (hoisting-безопасен): 1) данни/константи,
     2) функции, 3) top-level изпълнение (wiring) — САМО в края.
     ============================================================ -->
<script>
(function(){
"use strict";

/* ================================================================
   1. ДАННИ И КОНСТАНТИ — всички var дефиниции ПРЕДИ каквото и да е
   top-level изпълнение (виж KNOWN_ISSUES.md за бъга, който това решава)
   ================================================================ */
var LSKEY_UNLOCK="lunara_premium_unlocked", LSKEY_PLAN="lunara_premium_plan";
var LSKEY_SYMPTOM_LOG="lunara_symptom_log", LSKEY_RITUAL_LOG="lunara_ritual_log";
var LSKEY_VISITS="lunara_visit_log";
var LSKEY_OB_PROFILE="lunara_onboarding_profile", LSKEY_OB_DONE="lunara_onboarding_done";
var LSKEY_PERIODS="lunara_cycle_periods";

var selectedPlan="monthly";
var PLAN_LABEL={ monthly:"9,90 лв/мес", yearly:"79 лв/год" };

var BG_MONTHS=["Януари","Февруари","Март","Април","Май","Юни","Юли","Август","Септември","Октомври","Ноември","Декември"];
var BG_MONTHS_GEN=["януари","февруари","март","април","май","юни","юли","август","септември","октомври","ноември","декември"];
var BG_WEEKDAYS=["неделя","понеделник","вторник","сряда","четвъртък","петък","събота"];

var RITUAL_LIBRARY = {
  rest:  [ {name:"Йога Нидра за сън", desc:"Тих NSDR ритуал за дълбока почивка на нервната система.", carrier:174, beat:4},
           {name:"Соматично отпускане", desc:"Бавно сканиране на тялото, дъх по дъх, за да пуснеш напрежението.", carrier:136, beat:5} ],
  build: [ {name:"Дишане за яснота", desc:"Стимулира блуждаещия нерв и събужда фокуса за деня.", carrier:210, beat:10},
           {name:"Кутийно дишане", desc:"Равномерен ритъм 4-4-4-4 за лек тласък напред.", carrier:220, beat:11} ],
  peak:  [ {name:"Активна осъзнатост", desc:"Кратка практика за връзка с тялото в пика на енергията.", carrier:256, beat:13},
           {name:"Заземяващ дъх", desc:"5 минути, за да останеш центрирана, докато енергията е висока.", carrier:200, beat:10} ],
  ground:[ {name:"Тета за спокойствие", desc:"По-дълга практика срещу тревожност преди спада на енергията.", carrier:174, beat:6},
           {name:"Вечерно издишване", desc:"Бавно, удължено издишване за спад на кортизола.", carrier:160, beat:5} ]
};
var FOOD_LIBRARY = {
  rest:  ["топла чорба с леща и спанак", "печени тиквени семки", "какао с канела"],
  build: ["ленено семе в овесена каша", "тиквени семки с авокадо", "спанак и нахут"],
  peak:  ["пресни зеленчуци с тахан", "цитруси и орехи", "леща или риба, богата на омега-3"],
  ground:["сусамов тахан", "слънчогледови семки", "тъмен шоколад с високо съдържание на какао"]
};
var PURPOSE_LABEL = { rest:"Почивка", build:"Изграждане", peak:"Пик", ground:"Заземяване" };
var PURPOSE_TO_CYCLE = { rest:"menstrual", build:"follicular", peak:"ovulatory", ground:"luteal" };
var CYCLE_BADGE = { menstrual:"Менструална фаза", follicular:"Фоликуларна фаза", ovulatory:"Овулаторна фаза", luteal:"Лутеална фаза", unknown:"Лунна котва" };

/* чип → вътрешен сигнал за синтеза */
var SYMPTOM_SIGNAL = {
  "Спокойствие":"calm", "Тревожност":"anxious", "Подуване":"bloating",
  "Енергия":"energized", "Крампи":"pain", "Умора":"tired",
  "Либидо":"libido", "Ниско настроение":"low_mood", "Лош сън":"poor_sleep", "Главоболие":"headache"
};
/* кой сигнал "печели", когато днес са отбелязани няколко — грижовните първи */
var SIGNAL_PRIORITY = ["pain","anxious","poor_sleep","headache","low_mood","tired","bloating","libido","energized","calm"];
/* симптоми, които в последните дни пренастройват ритуала към заземяване */
var BIAS_SYMPTOMS = ["Тревожност","Крампи","Умора","Лош сън","Ниско настроение","Главоболие"];

/* образователни отговори при отбелязан чип — без диагнози, без предписания */
var CHIP_NOTES = {
  "Тревожност":"Подбрах ти по-дълъг успокояващ ритуал — нервната система е приоритет днес.",
  "Крампи":"Топлина, бавно дишане и магнезий-богата храна може да отпуснат спазъма.",
  "Подуване":"Нежно движение и вода помагат повече от ограничения.",
  "Умора":"Това е сигнал за почивка, не за повече. Дай си тих ден.",
  "Енергия":"Хубаво. Насочи я към нещо, което те храни — без да се пресилваш.",
  "Спокойствие":"Задръж това усещане. То е целта на котвата.",
  "Либидо":"Напълно нормален сигнал — при много жени желанието се покачва около средата на цикъла.",
  "Ниско настроение":"Нежно с теб днес. Ако това се повтаря в определени дни, „Прозрения“ ще покаже модела.",
  "Лош сън":"Сънят и цикълът са свързани — тъмна, хладна стая довечера може да помогне.",
  "Главоболие":"Отбелязано. Ако се връща в определени дни от цикъла, това е ценна информация и за лекар."
};

/* ================================================================
   БИБЛИОТЕКА ЗА ТРИСИГНАЛЕН СИНТЕЗ — 51 шаблона на български.
   c: цикличен сигнал (menstrual/follicular/ovulatory/luteal/unknown/any)
   m: лунен сигнал (new/waxing/full/waning/any)
   p: личен сигнал (от днешните чипове, виж SYMPTOM_SIGNAL; neutral/any)
   t: заглавие · n: наратив · e: енергия 1-10 · sc: ден за грижа към себе си
   Избор: най-конкретният шаблон печели (цикъл > луна > лично),
   при равенство — детерминиран избор по дата (pwPickByDate).
   ================================================================ */
var SYNTH_TEMPLATES = [
/* --- менструална фаза --- */
{c:"menstrual",m:"full",p:"anxious",t:"Ярка Луна, уморено тяло",n:"Пълнолунието може да усилва емоциите, а с менструация на върха това е двойна доза. Не се чуди защо днес всичко те дразни — хормоните и светлината работят заедно. Топла вана и тъмна стая са най-добрият ти отговор.",e:3,sc:true},
{c:"menstrual",m:"full",p:"any",t:"Пълна Луна, тих цикъл",n:"Небето свети с пълна сила, а тялото ти е в най-тихата си фаза. Този контраст не е конфликт — остави Луната да свети вместо теб. Днес е достатъчно просто да си.",e:3,sc:true},
{c:"menstrual",m:"new",p:"any",t:"Двойно новолуние",n:"Новолуние и менструация едновременно — двата ритъма са в най-тъмната си точка заедно. Векове наред това е било време за прибиране навътре. Позволи си го без угризения.",e:2,sc:true},
{c:"menstrual",m:"new",p:"tired",t:"Разрешение за почивка",n:"Тъмна Луна, първи дни на цикъла и умора — тялото ти казва едно и също по три начина. Днес почивката не е мързел, а най-смисленото нещо, което можеш да направиш. Утре започва нов кръг.",e:1,sc:true},
{c:"menstrual",m:"any",p:"pain",t:"Топлина преди всичко",n:"Крампите са мускулна работа — матката буквално тренира. Топлина върху корема, бавно дълбоко дишане и магнезий-богата храна може да отпуснат спазъма. Болка, която те спира от ежедневието, е тема за лекар, не за търпение.",e:2,sc:true},
{c:"menstrual",m:"any",p:"tired",t:"Най-ниската точка е и начало",n:"В първите дни на цикъла и естрогенът, и прогестеронът са на дъното — затова енергията ти е най-ниска сега. Оттук нататък кривата тръгва само нагоре. Днес — минимална програма.",e:2,sc:true},
{c:"menstrual",m:"waning",p:"any",t:"Освобождаване на два ритъма",n:"Намаляващата Луна и менструацията говорят на един език — пускане, освобождаване, край на цикъл. Добър ден да приключиш нещо малко и да не започваш нищо голямо.",e:3,sc:true},
{c:"menstrual",m:"waxing",p:"any",t:"Тялото почива, Луната расте",n:"Луната вече набира светлина, докато тялото ти още е в тихата си фаза. Няма нужда да я гониш — след ден-два и твоята енергия ще тръгне след нея. Днес само леко движение и топла храна.",e:3,sc:true},
{c:"menstrual",m:"any",p:"anxious",t:"Нежност към нервната система",n:"Менструация плюс тревожност е тежка комбинация с просто обяснение — спадът на хормоните прави нервната система по-чувствителна. Дълго издишване, топлина и по-малко екрани довечера.",e:2,sc:true},
{c:"menstrual",m:"any",p:"any",t:"Тиха фаза",n:"Тялото ти е в менструалната си фаза — най-тихата точка от вътрешния ти ритъм. Каквото и да носи денят, дай си правото на по-бавно темпо. Това не е слабост, а биология.",e:3,sc:true},
/* --- фоликуларна фаза --- */
{c:"follicular",m:"waxing",p:"any",t:"Двоен възход",n:"Естрогенът ти се покачва и Луната расте заедно с него — рядко подреждане на двата ритъма. Това е най-добрият прозорец за започване на нови неща. Използвай го за онова, което отлагаш.",e:7,sc:false},
{c:"follicular",m:"waxing",p:"energized",t:"Вятър в платната",n:"Фоликуларна фаза, растяща Луна и усещане за енергия — всичко сочи в една посока. Днес е ден за смели стъпки. Само не забравяй да ядеш и да спиш — възходът също иска гориво.",e:9,sc:false},
{c:"follicular",m:"new",p:"any",t:"Ново начало на светло",n:"Тялото ти вече набира скорост, а Луната тъкмо започва новия си кръг. Добър момент да си запишеш едно намерение за следващите две седмици — докато и двата ритъма растат.",e:6,sc:false},
{c:"follicular",m:"full",p:"any",t:"Светлина отвън, светлина отвътре",n:"Пълнолунието осветява всичко, а твоята енергия и без това се покачва. Внимавай само с преувеличаването — ярките дни изкушават да обещаеш повече, отколкото искаш. Избери едно важно нещо.",e:8,sc:false},
{c:"follicular",m:"full",p:"poor_sleep",t:"Будна под ярката Луна",n:"Някои изследвания засичат по-кратък сън около пълнолуние — а възходящата ти фаза също държи ума буден. Довечера: без екрани час преди лягане и по-хладна стая. Светлината навън не бива да е светлина вътре.",e:5,sc:false},
{c:"follicular",m:"any",p:"energized",t:"Строителен сезон",n:"Фоликуларната фаза е сезонът на строене — тялото буквално гради нова обвивка на яйцеклетката, а умът е по-възприемчив за ново. Учи, планирай, движи се. Днес всичко влиза по-лесно.",e:8,sc:false},
{c:"follicular",m:"any",p:"anxious",t:"Енергия с тревожен ръб",n:"Възходящата фаза дава енергия, но понякога тя излиза като напрежение. Разликата между вълнение и тревожност често е само в дъха — пет бавни издишвания и виж кое от двете е.",e:5,sc:false},
{c:"follicular",m:"waning",p:"any",t:"Твоят ритъм води",n:"Луната намалява, но твоят вътрешен сезон е възходящ — днес тялото ти има предимство пред небето. Използвай енергията си, а вечерта вземи от Луната урока ѝ: приключвай деня по-рано.",e:7,sc:false},
{c:"follicular",m:"any",p:"any",t:"Възходяща фаза",n:"Естрогенът се покачва ден след ден и с него — фокусът, настроението, желанието за хора. Това е фазата, в която започването е най-лесно. Какво чака да бъде започнато?",e:7,sc:false},
/* --- овулаторна фаза --- */
{c:"ovulatory",m:"full",p:"any",t:"Двоен пик",n:"Овулаторни дни под пълна Луна — двата ритъма едновременно в най-високата си точка. Енергията, увереността и нуждата от хора днес са на максимум. Похарчи ги на светло.",e:10,sc:false},
{c:"ovulatory",m:"full",p:"energized",t:"Върхът на вълната",n:"Това е най-високата точка, която двата ти ритъма могат да достигнат заедно. Ползвай я за най-трудния разговор, най-смелата стъпка, най-голямото нещо от списъка. Утрешното ти аз ще благодари.",e:10,sc:false},
{c:"ovulatory",m:"new",p:"any",t:"Тих връх",n:"Тялото ти е на върха си, а небето е тъмно — целият блясък днес е твой. Овулаторните дни носят естествена увереност и по-лесни думи. Използвай ги, дори без публика.",e:8,sc:false},
{c:"ovulatory",m:"waxing",p:"any",t:"Пик на фокуса",n:"Овулаторната фаза е кратка — само няколко дни, в които комуникацията и увереността са в пика си. Насрочи важните разговори за днес-утре, а рутинните задачи остави за после.",e:9,sc:false},
{c:"ovulatory",m:"any",p:"libido",t:"Тялото знае календара",n:"Покачено желание около средата на цикъла е биологията в най-чист вид — либидото естествено следва овулаторния прозорец. Нищо за коригиране, всичко е наред с теб.",e:9,sc:false},
{c:"ovulatory",m:"any",p:"headache",t:"Пик с облак",n:"Дори във върховата фаза тялото може да протестира — при някои жени рязката хормонална промяна около овулация носи главоболие. Вода, храна навреме и по-малко екрани. Ако се повтаря, дневникът ти ще го покаже.",e:5,sc:true},
{c:"ovulatory",m:"waning",p:"any",t:"Твоят връх, нейният отлив",n:"Луната се прибира, но твоят цикъл е в най-социалната си точка. Довери се на тялото — днес е ден за хора, думи и видимост. Небето ще те настигне.",e:8,sc:false},
{c:"ovulatory",m:"any",p:"any",t:"Отворен прозорец",n:"Овулаторните дни са най-краткият сезон на цикъла — прозорец от енергия, увереност и лекота в думите. Не е нужно да правиш всичко. Само не пропускай прозореца за важното.",e:9,sc:false},
/* --- лутеална фаза --- */
{c:"luteal",m:"waning",p:"any",t:"Двойно прибиране",n:"И Луната, и цикълът ти са във фаза на прибиране — енергията се връща навътре. Това е сезонът на довършването: приключвай, подреждай, казвай „не“. Започването остави за след няколко дни.",e:5,sc:false},
{c:"luteal",m:"waning",p:"low_mood",t:"Тежест, която има име",n:"Спадът на естрогена в късната лутеална фаза влияе на серотонина — по-тъмното настроение днес има биохимия зад себе си, не е твой провал. Светлина сутрин, движение и топла храна помагат повече, отколкото звучат.",e:3,sc:true},
{c:"luteal",m:"full",p:"any",t:"Ярка Луна, вътрешен сезон",n:"Пълнолунието кани навън, но лутеалната ти фаза дърпа навътре. Не е нужно да избираш страна — кратка разходка под ярката Луна, после ранно прибиране. И двата ритъма ще са доволни.",e:5,sc:false},
{c:"luteal",m:"full",p:"poor_sleep",t:"Светло небе, лек сън",n:"След овулация телесната температура се покачва с около половин градус, а пълнолунието при някои хора допълнително изтънява съня. Хладна стая, плътни завеси и без кофеин следобед — довечера си го върни.",e:4,sc:true},
{c:"luteal",m:"new",p:"any",t:"Подготовка на тъмно",n:"Новолунието и късният ти цикъл се движат към една и съща точка — нов старт след няколко дни. Днес е добре да разчистиш място за него: по-малко задачи, повече сън.",e:4,sc:false},
{c:"luteal",m:"any",p:"bloating",t:"Задръж водата, пусни вината",n:"Подуването в тази фаза е задържане на вода под влияние на прогестерона — толкова обичайно, че си има място в учебниците. Повече вода (да, наистина), нежно движение и по-малко сол. Тялото ти не е счупено.",e:4,sc:true},
{c:"luteal",m:"any",p:"anxious",t:"По-тънка кожа",n:"В лутеалната фаза нервната система е по-чувствителна на стрес — същото натоварване се усеща по-тежко. Не планирай повече, планирай по-малко. Дългото издишване е най-бързият бутон за успокояване.",e:4,sc:true},
{c:"luteal",m:"any",p:"low_mood",t:"Сезонът преди дъжда",n:"Дните преди менструация могат да носят по-тъмно настроение — хормоналният спад е реален и измерим. Отбелязвай го: ако се повтаря всеки цикъл, в „Прозрения“ ще видиш модела си черно на бяло. А това е сила.",e:3,sc:true},
{c:"luteal",m:"waxing",p:"any",t:"Различни посоки",n:"Луната расте, а твоят цикъл се прибира — днес небето и тялото ти не са в крак. Води се по тялото: то е по-близо. По-кратък списък, по-ранна вечер, по-топла храна.",e:4,sc:false},
{c:"luteal",m:"any",p:"any",t:"Сезон на прибиране",n:"Лутеалната фаза е есента на цикъла — енергията бавно се прибира, за да започне всичко отначало. Довършвай вместо да започваш, подреждай вместо да трупаш. Тялото ти строи основа за следващия кръг.",e:5,sc:false},
/* --- лунна котва (цикълът още не е опознат) --- */
{c:"unknown",m:"new",p:"any",t:"Новолуние — нулева точка",n:"Тъмната Луна е естествената нулева точка на месеца — векове наред е била сигнал за прибиране и ново намерение. Докато опознаваме цикъла ти, тя е твоята котва: днес е ден за тишина и начало.",e:3,sc:true},
{c:"unknown",m:"new",p:"tired",t:"Тъмно небе, тихо тяло",n:"Умора на новолуние — небето също е на нула. Дай си кратка вечер и дълъг сън. Лунният кръг започва отначало от утре, твоята енергия също.",e:2,sc:true},
{c:"unknown",m:"waxing",p:"any",t:"Растяща светлина",n:"Луната набира светлина всяка вечер — от тънък сърп до пълен кръг за около две седмици. Растящата половина на месеца е добро време да наддаваш и ти: по една малка стъпка на ден към нещо, което искаш.",e:6,sc:false},
{c:"unknown",m:"waxing",p:"energized",t:"В крак с Луната",n:"Енергията ти се покачва заедно с лунната светлина — добро съвпадение. Използвай деня за движение напред, но остави нещо и за утре: растящата Луна има още път.",e:8,sc:false},
{c:"unknown",m:"full",p:"any",t:"Пълнолуние — най-ярката нощ",n:"Тази вечер Луната изгрява срещу залязващото Слънце и свети цяла нощ — най-светлата точка на месеца. Ако усещаш повече напрежение или по-лек сън, не си само ти. Ярките нощи са за наблюдение, не за решения.",e:7,sc:false},
{c:"unknown",m:"full",p:"anxious",t:"Много светлина, много шум",n:"Пълнолунието усилва всичко — включително тревожните мисли. Приеми го като фон, не като истина за деня ти. Дълго издишване, разходка и тъмна спалня довечера.",e:4,sc:true},
{c:"unknown",m:"full",p:"poor_sleep",t:"Сън на пълна Луна",n:"Швейцарско изследване засича средно с около 20 минути по-кратък сън в нощите около пълнолуние — дори при закрити завеси. Ако тази нощ е била такава, днес карай на по-ниска предавка и си легни по-рано.",e:4,sc:true},
{c:"unknown",m:"waning",p:"any",t:"Отливът на месеца",n:"След пълнолунието Луната всяка вечер изгрява по-късно и се смалява — месецът се прибира. Това е естественото време за довършване и разтоварване. Какво можеш да пуснеш днес?",e:5,sc:false},
{c:"unknown",m:"waning",p:"low_mood",t:"И небето се смалява",n:"По-тъмни дни от лунния месец, по-тъмно настроение — понякога съвпадат. Малките неща държат: светлина сутрин, топла храна, един човек, с когото да поговориш. А намаляващата Луна винаги стига до ново начало.",e:3,sc:true},
{c:"unknown",m:"any",p:"any",t:"Лунна котва",n:"Още нямаме достатъчно данни за твоя цикъл, затова днес те води Луната — постоянен ритъм от 29,5 дни, който не зависи от нищо. Отбелязвай как се чувстваш и след време котвата ще стане лично твоя.",e:5,sc:false},
/* --- личен сигнал, независимо от фазата --- */
{c:"any",m:"any",p:"headache",t:"Ден с главоболие",n:"Отбележи го и не се насилвай. Вода, редовна храна и почивка от екрана са първата помощ. Ако главоболието се връща в определени дни от цикъла, дневникът ти ще хване модела — точно такива наблюдения са ценни и за лекар.",e:3,sc:true},
{c:"any",m:"any",p:"libido",t:"Сигнал от тялото",n:"Желанието е също толкова валиден сигнал, колкото енергията или умората — и също се движи по вътрешен ритъм. Отбелязвай го без цензура: след време ще видиш собствения си модел.",e:7,sc:false},
{c:"any",m:"any",p:"calm",t:"Спокойствието е умение",n:"Отбеляза спокойствие — задръж за момент и забележи как точно се усеща то в тялото. Нервната система запомня състоянията, които получават внимание. Това е и целта на цялата котва.",e:6,sc:false},
{c:"any",m:"any",p:"pain",t:"Болката е информация",n:"Болка, отбелязана навреме, е информация — за теб и за лекаря ти, ако потрябва. Топлина, покой и нежност днес. Болка, която пречи на ежедневието всеки месец, не е нещо за мълчаливо търпене.",e:3,sc:true}
];

/* последният синтезиран резултат — ползва се от плаващата точка и чиповете */
var lastSynth=null;

/* ================================================================
   2. ПОМОЩНИ ФУНКЦИИ
   ================================================================ */
function isUnlocked(){ try{ return localStorage.getItem(LSKEY_UNLOCK)==="1"; }catch(e){ return false; } }
function setUnlocked(plan){ try{ localStorage.setItem(LSKEY_UNLOCK,"1"); localStorage.setItem(LSKEY_PLAN,plan||"monthly"); }catch(e){} }
function onboardingDone(){ try{ return localStorage.getItem(LSKEY_OB_DONE)==="1"; }catch(e){ return true; } }
function setOnboardingDone(){ try{ localStorage.setItem(LSKEY_OB_DONE,"1"); }catch(e){} }

function pwToday(){ var d=new Date(); function p(n){ return n<10?"0"+n:""+n; } return d.getFullYear()+"-"+p(d.getMonth()+1)+"-"+p(d.getDate()); }
function pwSafeGet(k){ try{ return JSON.parse(localStorage.getItem(k)||"[]"); }catch(e){ return []; } }
function pwSafeSet(k,arr){ try{ localStorage.setItem(k, JSON.stringify(arr)); }catch(e){} }
function pwLoadPeriodsRaw(){ try{ return JSON.parse(localStorage.getItem(LSKEY_PERIODS)||"{}"); }catch(e){ return {}; } }
function pwSavePeriodsRaw(o){ try{ localStorage.setItem(LSKEY_PERIODS, JSON.stringify(o)); }catch(e){} }

function pwLogSymptom(label){
  var d=pwToday(); var log=pwSafeGet(LSKEY_SYMPTOM_LOG);
  var already=false; for(var i=0;i<log.length;i++){ if(log[i].date===d && log[i].symptom===label){ already=true; break; } }
  if(!already){ log.push({date:d, symptom:label}); pwSafeSet(LSKEY_SYMPTOM_LOG, log); }
}
function pwLogRitual(){
  var d=pwToday(); var log=pwSafeGet(LSKEY_RITUAL_LOG);
  var already=false; for(var i=0;i<log.length;i++){ if(log[i].date===d){ already=true; break; } }
  if(!already){ log.push({date:d}); pwSafeSet(LSKEY_RITUAL_LOG, log); }
}
function pwSymptomsToday(){
  var d=pwToday(), log=pwSafeGet(LSKEY_SYMPTOM_LOG), out=[];
  for(var i=0;i<log.length;i++){ if(log[i].date===d) out.push(log[i].symptom); }
  return out;
}

/* ---- streak (3/7/30 дни поред) ---- */
function pwRecordVisit(){
  var d=pwToday(); var log=pwSafeGet(LSKEY_VISITS);
  var already=false; for(var i=0;i<log.length;i++){ if(log[i].date===d){ already=true; break; } }
  if(!already){ log.push({date:d}); pwSafeSet(LSKEY_VISITS, log); }
}
function pwComputeStreak(){
  var log=pwSafeGet(LSKEY_VISITS), seen={};
  for(var i=0;i<log.length;i++) seen[log[i].date]=true;
  var n=0, dt=new Date();
  function keyOf(d){ function p(x){return x<10?"0"+x:""+x;} return d.getFullYear()+"-"+p(d.getMonth()+1)+"-"+p(d.getDate()); }
  while(seen[keyOf(dt)]){ n++; dt.setDate(dt.getDate()-1); }
  return n;
}
function pwStreakBadge(n){
  if(n>=30) return "Лунен ритъм · "+n+" дни ✦";
  if(n>=7) return "Цяла седмица! · "+n+" дни ✦";
  if(n>=3) return n+" дни поред ✦";
  return null;
}

/* ---- дати на започнали цикли от lunara_cycle_periods ---- */
function pwPeriodStarts(){
  var periods=pwLoadPeriodsRaw();
  function pad(n){ return n<10?"0"+n:""+n; }
  function fromKey(s){ var p=s.split('-'); return new Date(+p[0],+p[1]-1,+p[2]); }
  function toKey(d){ return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()); }
  function addDays(s,n){ var d=fromKey(s); d.setDate(d.getDate()+n); return toKey(d); }
  function diffDays(a,b){ return Math.round((fromKey(b)-fromKey(a))/86400000); }
  var keys=Object.keys(periods).sort();
  var starts=[];
  for(var i=0;i<keys.length;i++){ if(periods[addDays(keys[i],-1)]===undefined) starts.push(keys[i]); }
  return { starts:starts, periods:periods, addDays:addDays, diffDays:diffDays };
}

function pwPickByDate(list, salt){
  var d=new Date(); var n=d.getFullYear()*400 + d.getMonth()*31 + d.getDate() + (salt||0);
  return list[Math.abs(n) % list.length];
}

/* ---- сигнал 1: цикличен ---- */
function pwGetActivePhase(){
  var pc=pwPeriodStarts(), starts=pc.starts, tdy=pwToday();
  if(starts.length>=2){
    var cLens=[];
    for(var i=1;i<starts.length;i++) cLens.push(pc.diffDays(starts[i-1],starts[i]));
    var avgC=Math.round(cLens.reduce(function(a,b){return a+b;},0)/cLens.length);
    var range=Math.max.apply(null,cLens)-Math.min.apply(null,cLens);
    if(range<=9){
      var lastStart=starts[starts.length-1];
      var dayIn=pc.diffDays(lastStart,tdy)+1;
      if(dayIn>=1 && dayIn<=avgC+10){
        var pLen=1, cur=lastStart;
        while(pc.periods[pc.addDays(cur,pLen)]!==undefined) pLen++;
        if(dayIn<=pLen) return {source:"cycle", label:"Менструална фаза · ден "+dayIn, purpose:"rest", dayIn:dayIn, avgC:avgC, lastStart:lastStart};
        if(dayIn<=Math.round(avgC*0.45)) return {source:"cycle", label:"Фоликуларна фаза · ден "+dayIn, purpose:"build", dayIn:dayIn, avgC:avgC, lastStart:lastStart};
        if(dayIn<=Math.round(avgC*0.55)) return {source:"cycle", label:"Овулаторна фаза · ден "+dayIn, purpose:"peak", dayIn:dayIn, avgC:avgC, lastStart:lastStart};
        return {source:"cycle", label:"Лутеална фаза · ден "+dayIn, purpose:"ground", dayIn:dayIn, avgC:avgC, lastStart:lastStart};
      }
    }
  }
  var dayInfo=(window.LUNAR && window.LUNAR.days && window.LUNAR.days[tdy]) ? window.LUNAR.days[tdy] : null;
  var illum=dayInfo?dayInfo.illum:0.5, waxing=dayInfo?!!dayInfo.waxing:true;
  if(illum<0.15) return {source:"moon", label:"Новолуние", purpose:"rest"};
  if(illum>0.85) return {source:"moon", label:"Пълнолуние", purpose:"peak"};
  return waxing ? {source:"moon", label:"Растяща луна", purpose:"build"} : {source:"moon", label:"Намаляваща луна", purpose:"ground"};
}

/* ---- сигнал 2: лунен ---- */
function pwGetMoonInfo(){
  var tdy=pwToday();
  var d=(window.LUNAR && window.LUNAR.days && window.LUNAR.days[tdy]) ? window.LUNAR.days[tdy] : null;
  if(!d) return { illum:0.5, waxing:true, lunar_day:null, rise:null, set:null, phaseObj:null };
  return {
    illum:(typeof d.illum==="number"?d.illum:0.5), waxing:!!d.waxing,
    lunar_day:(typeof d.lunar_day==="number"?d.lunar_day:null),
    rise:d.rise||null, set:d.set||null, phaseObj:d.phase||null
  };
}
function pwGetMoonSignal(mi){
  if(mi.phaseObj && mi.phaseObj.type){
    if(mi.phaseObj.type==="NM") return "new";
    if(mi.phaseObj.type==="FM") return "full";
    if(mi.phaseObj.type==="FQ") return "waxing";
    if(mi.phaseObj.type==="LQ") return "waning";
  }
  if(mi.illum<=0.12) return "new";
  if(mi.illum>=0.88) return "full";
  return mi.waxing ? "waxing" : "waning";
}
function pwMoonPhaseName(mi){
  if(mi.phaseObj && mi.phaseObj.name) return mi.phaseObj.name;
  if(mi.illum<=0.12) return "Новолуние";
  if(mi.illum>=0.88) return "Пълнолуние";
  if(mi.waxing) return mi.illum<0.45 ? "Растящ сърп" : (mi.illum<=0.60 ? "Първа четвърт" : "Растяща Луна");
  return mi.illum>0.60 ? "Намаляваща Луна" : (mi.illum>=0.40 ? "Последна четвърт" : "Намаляващ сърп");
}
function pwNextNewMoon(fromS){
  if(window.LUNAR && window.LUNAR.phases){
    for(var i=0;i<window.LUNAR.phases.length;i++){
      var ph=window.LUNAR.phases[i];
      if(ph.type==="NM" && ph.date>=fromS) return ph;
    }
  }
  return null;
}

/* ---- сигнал 3: личен (от днешните чипове) ---- */
function pwGetPersonalSignal(){
  var syms=pwSymptomsToday(), have={};
  for(var i=0;i<syms.length;i++){ var s=SYMPTOM_SIGNAL[syms[i]]; if(s) have[s]=true; }
  for(var j=0;j<SIGNAL_PRIORITY.length;j++){ if(have[SIGNAL_PRIORITY[j]]) return SIGNAL_PRIORITY[j]; }
  return "neutral";
}

function pwGetRecentBias(){
  var log=pwSafeGet(LSKEY_SYMPTOM_LOG);
  function daysAgo(n){ var dt=new Date(); dt.setDate(dt.getDate()-n); function p(x){return x<10?"0"+x:""+x;} return dt.getFullYear()+"-"+p(dt.getMonth()+1)+"-"+p(dt.getDate()); }
  var recent={};
  for(var i=0;i<3;i++){
    var day=daysAgo(i);
    log.forEach(function(e){ if(e.date===day){ recent[e.symptom]=(recent[e.symptom]||0)+1; } });
  }
  var top=null, topCount=0;
  Object.keys(recent).forEach(function(s){ if(recent[s]>topCount){ topCount=recent[s]; top=s; } });
  if(topCount>=2 && BIAS_SYMPTOMS.indexOf(top)>=0) return top;
  return null;
}

/* ================================================================
   3. СИНТЕЗ — трите сигнала → един дневен наратив.
   Точност на избора: цикъл (тежест 4) > луна (2) > лично (1);
   най-високият сбор печели, при равенство — стабилен избор по дата.
   Последна защита: генеричен шаблон по purpose на активната фаза.
   ================================================================ */
function synthesizeDay(){
  var phase=pwGetActivePhase();
  var mi=pwGetMoonInfo();
  var c=(phase.source==="cycle") ? (PURPOSE_TO_CYCLE[phase.purpose]||"unknown") : "unknown";
  var m=pwGetMoonSignal(mi);
  var p=pwGetPersonalSignal();

  var best=[], bestScore=-1;
  for(var i=0;i<SYNTH_TEMPLATES.length;i++){
    var t=SYNTH_TEMPLATES[i];
    if(t.c!=="any" && t.c!==c) continue;
    if(t.m!=="any" && t.m!==m) continue;
    if(t.p!=="any" && t.p!==p) continue;
    var s=(t.c!=="any"?4:0)+(t.m!=="any"?2:0)+(t.p!=="any"?1:0);
    if(s>bestScore){ bestScore=s; best=[t]; }
    else if(s===bestScore){ best.push(t); }
  }
  var tpl = best.length ? pwPickByDate(best,3) : {
    c:c,m:m,p:p, t:PURPOSE_LABEL[phase.purpose]||"Днес",
    n:"Днес котвата ти е "+(phase.label||"Луната").toLowerCase()+". Слушай тялото си и отбелязвай как се чувстваш — така съветите стават все по-твои.",
    e:5, sc:phase.purpose==="rest"
  };
  lastSynth={ tpl:tpl, cycle:c, moon:m, personal:p, phase:phase, moonInfo:mi };
  return lastSynth;
}

/* ================================================================
   4. РЕНДЕР НА „ДНЕС“ — hero, лунна карта, циклична карта, floating dot
   ================================================================ */
function renderDailyNarrative(){
  var s=synthesizeDay(), tpl=s.tpl, mi=s.moonInfo;
  var el;

  var now=new Date();
  el=document.getElementById('pwHeroDate');
  if(el) el.textContent=now.getDate()+" "+BG_MONTHS_GEN[now.getMonth()]+", "+BG_WEEKDAYS[now.getDay()];
  el=document.getElementById('pwHeroTitle'); if(el) el.textContent=tpl.t;
  el=document.getElementById('pwHeroNarrative'); if(el) el.textContent=tpl.n;

  /* energy bar 1-10 с градиент по ниво */
  var fill=document.getElementById('pwEnergyFill');
  if(fill){
    fill.style.width=(tpl.e*10)+"%";
    fill.className="pw-energy-fill "+(tpl.e<=3?"low":(tpl.e<=7?"mid":"high"));
  }
  el=document.getElementById('pwEnergyVal'); if(el) el.textContent=tpl.e+"/10";

  /* badges: фаза на цикъла + лунна фаза + streak */
  var badges=document.getElementById('pwHeroBadges');
  if(badges){
    var html='<span class="pw-badge cycle">'+(s.phase.source==="cycle"?CYCLE_BADGE[s.cycle]:CYCLE_BADGE.unknown)+'</span>';
    html+='<span class="pw-badge moon">☾ '+pwMoonPhaseName(mi)+'</span>';
    var sb=pwStreakBadge(pwComputeStreak());
    if(sb) html+='<span class="pw-badge streak">'+sb+'</span>';
    badges.innerHTML=html;
  }

  /* CSS луна: сянката се измества според осветеността и посоката */
  var shadow=document.getElementById('pwMoonShadow');
  if(shadow && shadow.style){
    var off=Math.round(mi.illum*46);
    shadow.style.transform="translateX("+(mi.waxing?-off:off)+"px)";
  }

  /* панел „грижа към себе си“ */
  el=document.getElementById('pwSelfCare'); if(el) el.style.display = tpl.sc ? "flex" : "none";

  /* лунна карта */
  el=document.getElementById('pwMoonPhaseName'); if(el) el.textContent=pwMoonPhaseName(mi);
  var rows=document.getElementById('pwMoonRows');
  if(rows){
    var mh='<div><span>Осветеност</span><b>'+Math.round(mi.illum*100)+'%</b></div>';
    if(mi.lunar_day!==null) mh+='<div><span>Лунен ден</span><b>'+mi.lunar_day+'</b></div>';
    if(mi.rise||mi.set) mh+='<div><span>Изгрев · залез</span><b>'+(mi.rise||"—")+' · '+(mi.set||"—")+'</b></div>';
    rows.innerHTML=mh;
  }

  /* циклична карта */
  var cbig=document.getElementById('pwCycleBig'), crows=document.getElementById('pwCycleRows');
  if(cbig && crows){
    if(s.phase.source==="cycle"){
      cbig.textContent="Ден "+s.phase.dayIn;
      var ch='<div><span>Фаза</span><b>'+CYCLE_BADGE[s.cycle]+'</b></div>';
      if(s.phase.avgC && s.phase.lastStart){
        var pc=pwPeriodStarts();
        var toNext=pc.diffDays(pwToday(), pc.addDays(s.phase.lastStart, s.phase.avgC));
        ch+='<div><span>Следваща менстр.</span><b>'+(toNext>0?("след ~"+toNext+" дни"):"наближава")+'</b></div>';
      }
      crows.innerHTML=ch;
    } else {
      var pc2=pwPeriodStarts();
      cbig.textContent="Лунна котва";
      var ch2="";
      if(pc2.starts.length){
        var since=pc2.diffDays(pc2.starts[pc2.starts.length-1], pwToday());
        ch2+='<div><span>Последна менстр.</span><b>преди '+since+' дни</b></div>';
        ch2+='<div class="pwm-hint">Логни още един цикъл, за да виждаш фазата си тук.</div>';
      } else {
        ch2+='<div class="pwm-hint">Отбележи първия ден на менструацията в „Моят цикъл“ — тогава тук ще виждаш реалната си фаза.</div>';
        var nm=pwNextNewMoon(pwToday());
        if(nm) ch2+='<div><span>Следв. новолуние</span><b>'+pwFmtShort(nm.date)+'</b></div>';
      }
      crows.innerHTML=ch2;
    }
  }

  updateFab();
}

function pwFmtShort(s){ var p=s.split("-"); return (+p[2])+" "+BG_MONTHS_GEN[+p[1]-1]; }

/* плаваща точка на базовата страница */
function updateFab(){
  var fab=document.getElementById('pwFab'), txt=document.getElementById('pwFabText');
  if(!fab) return;
  if(isUnlocked() && onboardingDone() && lastSynth){
    if(txt) txt.textContent="Днес: "+lastSynth.tpl.t+" — Влез";
    fab.style.display="flex";
  } else {
    fab.style.display="none";
  }
}

/* ================================================================
   5. МОДАЛ, CHECKOUT, ТАБОВЕ
   ================================================================ */
function pwOpen(){
  var m=document.getElementById('pwModal'); if(!m) return;
  m.classList.add('open');
  refreshPwState();
}
function pwClose(){
  var m=document.getElementById('pwModal'); if(m) m.classList.remove('open');
}
function refreshPwState(){
  var locked=document.getElementById('pwLocked');
  var processing=document.getElementById('pwProcessing');
  var success=document.getElementById('pwSuccess');
  var unlockedView=document.getElementById('pwUnlocked');
  var onboarding=document.getElementById('pwOnboarding');
  var cardLock=document.getElementById('pwCardLock');
  var cardBtn=document.getElementById('pwCardBtn');
  var modal=document.getElementById('pwModal');
  if(isUnlocked()){
    if(locked) locked.style.display='none';
    if(processing) processing.style.display='none';
    if(success) success.style.display='none';
    if(cardLock) cardLock.textContent='✓';
    if(cardBtn) cardBtn.textContent='Отвори →';
    if(!onboardingDone() && onboarding){
      unlockedView.style.display='none';
      onboarding.style.display='block';
      initOnboarding();
    } else {
      if(onboarding) onboarding.style.display='none';
      unlockedView.style.display='block';
      initRitual(); initCycle();
      /* streak расте само при реално влизане в модула, не при зареждане на страницата */
      if(modal && modal.classList.contains('open')) pwRecordVisit();
      renderDailyNarrative();
      var pane=document.getElementById('pwPaneRitual');
      if(pane){ pane.classList.remove('pw-anim'); void pane.offsetWidth; pane.classList.add('pw-anim'); }
    }
  } else {
    if(locked) locked.style.display='block';
    if(processing) processing.style.display='none';
    if(success) success.style.display='none';
    if(unlockedView) unlockedView.style.display='none';
    if(onboarding) onboarding.style.display='none';
    if(cardLock) cardLock.textContent='🔒';
    if(cardBtn) cardBtn.textContent='Разгледай →';
  }
  updateFab();
}

function selectPlan(p){
  selectedPlan=p;
  var mb=document.getElementById('pwPlanMonthly'), yb=document.getElementById('pwPlanYearly');
  if(mb) mb.setAttribute('aria-pressed', p==="monthly");
  if(yb) yb.setAttribute('aria-pressed', p==="yearly");
  var bp=document.getElementById('pwBuyPrice'); if(bp) bp.textContent=PLAN_LABEL[p];
}

function startCheckout(){
  document.getElementById('pwLocked').style.display='none';
  document.getElementById('pwProcessing').style.display='block';
  setTimeout(function(){
    setUnlocked(selectedPlan);
    document.getElementById('pwProcessing').style.display='none';
    document.getElementById('pwSuccess').style.display='block';
  }, 1400);
}
function enterModule(){
  document.getElementById('pwSuccess').style.display='none';
  refreshPwState();
}

function switchTab(tab){
  document.getElementById('pwTabRitual').setAttribute('aria-pressed', tab==='ritual');
  document.getElementById('pwTabCycle').setAttribute('aria-pressed', tab==='cycle');
  document.getElementById('pwTabInsights').setAttribute('aria-pressed', tab==='insights');
  document.getElementById('pwPaneRitual').style.display = tab==='ritual' ? 'block':'none';
  document.getElementById('pwPaneCycle').style.display = tab==='cycle' ? 'block':'none';
  document.getElementById('pwPaneInsights').style.display = tab==='insights' ? 'block':'none';
  if(tab==='insights') renderInsights();
  var pane=document.getElementById(tab==='ritual'?'pwPaneRitual':(tab==='cycle'?'pwPaneCycle':'pwPaneInsights'));
  if(pane){ pane.classList.remove('pw-anim'); void pane.offsetWidth; pane.classList.add('pw-anim'); }
}

/* ================================================================
   6. ОНБОРДИНГ — 3 стъпки след отключване, веднъж (localStorage)
   ================================================================ */
var obInited=false, obSelectedDate=null;

function obShowStep(n){
  for(var i=1;i<=3;i++){
    var st=document.getElementById('pwObStep'+i);
    if(st) st.style.display = (i===n) ? 'block' : 'none';
    var dot=document.getElementById('pwObDot'+i);
    if(dot){ if(i===n) dot.classList.add('on'); else dot.classList.remove('on'); }
  }
}

function obCollectProfile(){
  var profile={};
  var age=document.getElementById('pwObAge');
  if(age && age.value){
    var a=parseInt(age.value,10);
    if(!isNaN(a) && a>=18 && a<=55) profile.age=a;
  }
  var contra=document.getElementById('pwObContra');
  if(contra){
    var cSel=contra.querySelector('[aria-pressed="true"]');
    if(cSel) profile.contraception=cSel.getAttribute('data-v');
  }
  var cond=document.getElementById('pwObCond');
  if(cond){
    var list=[], pressed=cond.querySelectorAll('[aria-pressed="true"]');
    for(var i=0;i<pressed.length;i++) list.push(pressed[i].getAttribute('data-v'));
    if(list.length) profile.conditions=list;
  }
  try{ localStorage.setItem(LSKEY_OB_PROFILE, JSON.stringify(profile)); }catch(e){}
  return profile;
}

function obRenderCal(){
  var wrap=document.getElementById('pwObCal'); if(!wrap) return;
  var now=new Date();
  var months=[
    {y:(now.getMonth()===0?now.getFullYear()-1:now.getFullYear()), m:(now.getMonth()===0?11:now.getMonth()-1)},
    {y:now.getFullYear(), m:now.getMonth()}
  ];
  function pad(n){ return n<10?"0"+n:""+n; }
  var tdy=pwToday(), html="";
  for(var mi=0;mi<months.length;mi++){
    var y=months[mi].y, m=months[mi].m;
    html+='<div class="pwob-cal-month">';
    html+='<div class="pwob-cal-title">'+BG_MONTHS[m]+' '+y+'</div>';
    html+='<div class="pwc-dow"><span>Пн</span><span>Вт</span><span>Ср</span><span>Чт</span><span>Пт</span><span>Сб</span><span>Нд</span></div>';
    html+='<div class="pwob-cal-grid">';
    var first=new Date(y,m,1);
    var startDow=(first.getDay()+6)%7;
    var daysIn=new Date(y,m+1,0).getDate();
    for(var i=0;i<startDow;i++) html+='<span class="pwob-day empty"></span>';
    for(var d=1;d<=daysIn;d++){
      var k=y+"-"+pad(m+1)+"-"+pad(d);
      var dis=(k>tdy)?' disabled':'';
      var sel=(k===obSelectedDate)?' sel':'';
      html+='<button type="button" class="pwob-day'+sel+'" data-k="'+k+'"'+dis+'>'+d+'</button>';
    }
    html+='</div></div>';
  }
  wrap.innerHTML=html;
}

function obBuildSummary(profile){
  var box=document.getElementById('pwObSummary'); if(!box) return;
  var CONTRA_LABEL={ none:"без хормонална контрацепция", pill:"хапче", ring:"пръстен", iud:"спирала", other:"друга", na:"" };
  var parts=[];
  if(profile.age) parts.push("на "+profile.age);
  if(profile.contraception && CONTRA_LABEL[profile.contraception]) parts.push(CONTRA_LABEL[profile.contraception]);
  var html="";
  html+='<div class="pwob-sum-row"><span class="b">✦</span><span class="tx">Котвата е настроена'+(parts.length?(" — "+parts.join(", ")):"")+'.</span></div>';
  if(obSelectedDate){
    html+='<div class="pwob-sum-row"><span class="b">✦</span><span class="tx">Първи ден на последната менструация: <b>'+pwFmtShort(obSelectedDate)+'</b>. Още от днес виждаш реалната си фаза — а колкото повече дни отбелязваш, толкова по-точна става картината.</span></div>';
  } else {
    html+='<div class="pwob-sum-row"><span class="b">✦</span><span class="tx">Докато опознаем цикъла ти, Луната е твоята котва — постоянен ритъм от 29,5 дни. Отбележи първата си менструация в „Моят цикъл“, когато дойде.</span></div>';
  }
  if(profile.conditions && profile.conditions.length && profile.conditions.indexOf("none")<0 && profile.conditions.indexOf("na")<0){
    html+='<div class="pwob-sum-row"><span class="b">✦</span><span class="tx">Отбелязаните състояния остават само на това устройство. Съветите тук са образователни — твоят лекар остава първият източник за тях.</span></div>';
  }
  if(profile.contraception==="pill"||profile.contraception==="ring"||profile.contraception==="iud"){
    html+='<div class="pwob-sum-row"><span class="b">✦</span><span class="tx">При хормонална контрацепция естествените фази може да не се проявяват по същия начин — ще го имаме предвид в тона на съветите.</span></div>';
  }
  html+='<div class="pwob-sum-row"><span class="b">✦</span><span class="tx">Всяка сутрин те чака личен прочит на деня — от цикъла ти, Луната и това как се чувстваш.</span></div>';
  box.innerHTML=html;
}

function initOnboarding(){
  if(obInited) return; obInited=true;

  /* стъпка 1: чипс-групи */
  var contra=document.getElementById('pwObContra');
  if(contra) contra.addEventListener('click', function(e){
    var b=e.target.closest('.pwchip'); if(!b) return;
    var all=contra.querySelectorAll('.pwchip');
    for(var i=0;i<all.length;i++) all[i].setAttribute('aria-pressed', all[i]===b ? "true":"false");
  });
  var cond=document.getElementById('pwObCond');
  if(cond) cond.addEventListener('click', function(e){
    var b=e.target.closest('.pwchip'); if(!b) return;
    var v=b.getAttribute('data-v');
    var on=b.getAttribute('aria-pressed')==="true";
    if(v==="none"||v==="na"){
      /* „Без“ и „Не казвам“ изключват останалите */
      var all=cond.querySelectorAll('.pwchip');
      for(var i=0;i<all.length;i++) all[i].setAttribute('aria-pressed',"false");
      b.setAttribute('aria-pressed', !on);
    } else {
      var exNone=cond.querySelector('[data-v="none"]'), exNa=cond.querySelector('[data-v="na"]');
      if(exNone) exNone.setAttribute('aria-pressed',"false");
      if(exNa) exNa.setAttribute('aria-pressed',"false");
      b.setAttribute('aria-pressed', !on);
    }
  });

  function toStep2(){ obShowStep(2); obRenderCal(); }
  function toStep3(){ obBuildSummary(obCollectProfile()); obShowStep(3); }

  var n1=document.getElementById('pwObNext1'); if(n1) n1.addEventListener('click', function(){ obCollectProfile(); toStep2(); });
  var s1=document.getElementById('pwObSkip1'); if(s1) s1.addEventListener('click', toStep2);

  /* стъпка 2: мини календар */
  var cal=document.getElementById('pwObCal');
  if(cal) cal.addEventListener('click', function(e){
    var b=e.target.closest('.pwob-day'); if(!b || b.disabled || b.classList.contains('empty')) return;
    obSelectedDate=b.getAttribute('data-k');
    var all=cal.querySelectorAll('.pwob-day');
    for(var i=0;i<all.length;i++){ if(all[i].classList) all[i].classList.remove('sel'); }
    b.classList.add('sel');
    var n2b=document.getElementById('pwObNext2'); if(n2b) n2b.disabled=false;
  });
  var n2=document.getElementById('pwObNext2');
  if(n2) n2.addEventListener('click', function(){
    if(obSelectedDate){
      var periods=pwLoadPeriodsRaw();
      if(periods[obSelectedDate]===undefined){ periods[obSelectedDate]="medium"; pwSavePeriodsRaw(periods); }
    }
    toStep3();
  });
  var s2=document.getElementById('pwObSkip2'); if(s2) s2.addEventListener('click', function(){ obSelectedDate=null; toStep3(); });

  /* стъпка 3: вход */
  var enter=document.getElementById('pwObEnter');
  if(enter) enter.addEventListener('click', function(){ setOnboardingDone(); refreshPwState(); });

  obShowStep(1);
}

/* ================================================================
   7. РИТУАЛ — дневна котва (реален Web Audio, бинаурален/изохронен)
   ================================================================ */
var ritualInited=false;
function initRitual(){
  if(ritualInited){ return; } ritualInited=true;

  var tk=pwToday();
  var dayInfo=(window.LUNAR && window.LUNAR.days && window.LUNAR.days[tk]) ? window.LUNAR.days[tk] : null;
  var illum = dayInfo ? dayInfo.illum : 0.5;

  var phase=pwGetActivePhase();
  var bias=pwGetRecentBias();
  var purpose=phase.purpose;
  var whyNote=document.getElementById('pwWhyNote');
  if(bias){
    purpose="ground";
    if(whyNote){ whyNote.textContent="Забелязахме, че напоследък отбелязваш повече „"+bias.toLowerCase()+"“ — затова днес предлагаме по-успокояваща практика вместо стандартната за фазата."; whyNote.classList.add('show'); }
  } else if(whyNote){
    whyNote.textContent = phase.source==="cycle"
      ? "Базирано на реалния ти цикъл, изчислен от логнатите дати."
      : "Нямаме достатъчно данни за цикъла ти още, затова следваме лунната фаза като котва.";
    whyNote.classList.add('show');
  }

  var ritual=pwPickByDate(RITUAL_LIBRARY[purpose], 0);
  var food=pwPickByDate(FOOD_LIBRARY[purpose], 7);

  var rn=document.getElementById('pwRitualName'); if(rn) rn.textContent=ritual.name;
  var rd=document.getElementById('pwRitualDesc'); if(rd) rd.textContent=ritual.desc;
  var ft=document.getElementById('pwFoodText'); if(ft) ft.textContent="Добави, не ограничавай — днес например "+food+", ако ти се яде. Без правила, без числа, без вина.";
  var lt=document.getElementById('pwLightText');
  if(lt) lt.textContent = (illum<0.15||illum>0.85)
    ? "Тази вечер: пълна тъмнина. Без екрани час преди сън — така мелатонинът се вдига най-силно."
    : "Дръж вечерите тъмни и хладни. Синята светлина късно вечер обърква вътрешния часовник.";

  /* --- Web Audio двигател: истински бинаурален (слушалки) / изохронен (колонка) --- */
  var ctx=null, nodes=null, playing=false, mode="binaural";
  var CARRIER=ritual.carrier, BEAT=ritual.beat;
  function startAudio(){
    if(!ctx){ var AC=window.AudioContext||window.webkitAudioContext; ctx=new AC(); }
    if(ctx.state==="suspended") ctx.resume();
    var master=ctx.createGain(); master.gain.value=0; master.connect(ctx.destination);
    if(mode==="binaural"){
      var oL=ctx.createOscillator(), oR=ctx.createOscillator();
      var pL=ctx.createStereoPanner(), pR=ctx.createStereoPanner();
      pL.pan.value=-1; pR.pan.value=1; oL.type=oR.type="sine";
      oL.frequency.value=CARRIER; oR.frequency.value=CARRIER+BEAT;
      oL.connect(pL).connect(master); oR.connect(pR).connect(master);
      oL.start(); oR.start(); nodes={osc:[oL,oR],master:master};
    } else {
      var o=ctx.createOscillator(); o.type="sine"; o.frequency.value=CARRIER;
      var gate=ctx.createGain(); gate.gain.value=0.5;
      var lfo=ctx.createOscillator(); lfo.type="square"; lfo.frequency.value=BEAT;
      var lg=ctx.createGain(); lg.gain.value=0.5;
      lfo.connect(lg).connect(gate.gain); o.connect(gate).connect(master);
      o.start(); lfo.start(); nodes={osc:[o,lfo],master:master};
    }
    master.gain.linearRampToValueAtTime(0.055, ctx.currentTime+1.2);
  }
  function stopAudio(){
    if(!nodes) return; var n=nodes; nodes=null;
    try{ n.master.gain.linearRampToValueAtTime(0, ctx.currentTime+0.6); }catch(e){}
    setTimeout(function(){ n.osc.forEach(function(o){ try{ o.stop(); }catch(e){} }); },700);
  }
  var modeBin=document.getElementById('pwModeBin'), modeIso=document.getElementById('pwModeIso'), modeNote=document.getElementById('pwModeNote');
  function setMode(m){
    mode=m;
    if(modeBin) modeBin.setAttribute('aria-pressed', m==="binaural");
    if(modeIso) modeIso.setAttribute('aria-pressed', m==="isochronic");
    if(modeNote) modeNote.textContent = m==="binaural" ? "Бинаурален режим — работи само със слушалки." : "Изохронен режим — работи и през колонката.";
    if(playing){ stopAudio(); startAudio(); }
  }
  if(modeBin) modeBin.addEventListener('click', function(){ setMode('binaural'); });
  if(modeIso) modeIso.addEventListener('click', function(){ setMode('isochronic'); });

  var playBtn=document.getElementById('pwPlayBtn');
  var breath=document.getElementById('pwBreath'), breathLabel=document.getElementById('pwBreathLabel');
  var breathTimer=null;
  function runBreath(){
    breath.classList.add('run'); var t0=Date.now();
    function tick(){ var t=((Date.now()-t0)%10000)/1000; breathLabel.textContent = t<4 ? "Вдишай…" : "Издишай…"; }
    tick(); breathTimer=setInterval(tick,250);
  }
  function stopBreath(){ breath.classList.remove('run'); breathLabel.textContent=""; if(breathTimer){ clearInterval(breathTimer); breathTimer=null; } }
  if(playBtn) playBtn.addEventListener('click', function(){
    playing=!playing;
    if(playing){ startAudio(); runBreath(); playBtn.textContent="Спри"; playBtn.classList.add('playing'); pwLogRitual(); }
    else { stopAudio(); stopBreath(); playBtn.textContent="Пусни"; playBtn.classList.remove('playing'); }
  });
  var openPlayerBtn=document.getElementById('pwOpenPlayer');
  if(openPlayerBtn) openPlayerBtn.addEventListener('click', function(){ document.getElementById('pwPlayer').classList.add('open'); });

  /* бърз лог — 10 чипа; всяко отбелязване обновява и дневния синтез */
  var chipsWrap=document.getElementById('pwChips'), loggerNote=document.getElementById('pwLoggerNote');
  var cardNerve=document.getElementById('pwCardNerve');
  if(chipsWrap){
    /* възстанови чиповете, отбелязани по-рано днес */
    var todays=pwSymptomsToday();
    var allChips=chipsWrap.querySelectorAll('.pwchip');
    for(var ci=0;ci<allChips.length;ci++){
      if(todays.indexOf(allChips[ci].textContent.trim())>=0) allChips[ci].setAttribute('aria-pressed',"true");
    }
    chipsWrap.addEventListener('click', function(e){
      var chip=e.target.closest('.pwchip'); if(!chip) return;
      var on=chip.getAttribute('aria-pressed')==="true";
      chip.setAttribute('aria-pressed', !on);
      var label=chip.textContent.trim();
      if(!on) pwLogSymptom(label);
      if(!on && CHIP_NOTES[label]){ loggerNote.textContent=CHIP_NOTES[label]; loggerNote.classList.add('show'); }
      if(!on && (label==="Тревожност"||label==="Крампи") && cardNerve){
        cardNerve.classList.add('flash'); setTimeout(function(){ cardNerve.classList.remove('flash'); },2200);
      }
      if(!chipsWrap.querySelector('[aria-pressed="true"]')) loggerNote.classList.remove('show');
      /* видимо възнаграждение: наративът откликва веднага на новия сигнал */
      renderDailyNarrative();
      var hero=document.getElementById('pwHero');
      if(hero){ hero.classList.remove('pw-hero-pulse'); void hero.offsetWidth; hero.classList.add('pw-hero-pulse'); }
    });
  }

  var careBtn=document.getElementById('pwCareBtn'), careReveal=document.getElementById('pwCareReveal');
  if(careBtn) careBtn.addEventListener('click', function(){
    var open=careReveal.classList.toggle('show');
    careBtn.textContent = open ? "Скрий" : "Покажи към кого";
  });
}

/* ================================================================
   8. МОЯТ ЦИКЪЛ — календар с реални лунни фази + честни прогнози
   ================================================================ */
var cycleInited=false;
function initCycle(){
  if(cycleInited) return; cycleInited=true;

  var mem={};
  var store={
    get:function(k){ try{ var v=localStorage.getItem(k); return v==null?null:v; }catch(e){ return mem[k]!=null?mem[k]:null; } },
    set:function(k,v){ try{ localStorage.setItem(k,v); }catch(e){ mem[k]=v; } }
  };
  var KEY=LSKEY_PERIODS;
  function loadPeriods(){ try{ return JSON.parse(store.get(KEY)||"{}"); }catch(e){ return {}; } }
  function savePeriods(o){ store.set(KEY, JSON.stringify(o)); }
  var periods=loadPeriods();

  var MONTHS=BG_MONTHS;
  function pad(n){ return n<10?"0"+n:""+n; }
  function key(y,m,d){ return y+"-"+pad(m+1)+"-"+pad(d); }
  function fromKey(s){ var p=s.split("-"); return new Date(+p[0],+p[1]-1,+p[2]); }
  function addDays(s,n){ var d=fromKey(s); d.setDate(d.getDate()+n); return key(d.getFullYear(),d.getMonth(),d.getDate()); }
  function diffDays(a,b){ return Math.round((fromKey(b)-fromKey(a))/86400000); }
  function todayKeyC(){ var d=new Date(); return key(d.getFullYear(),d.getMonth(),d.getDate()); }

  function getMoon(s){
    if(window.LUNAR && window.LUNAR.days && window.LUNAR.days[s]){
      var d=window.LUNAR.days[s];
      return { illum:(typeof d.illum==="number"?d.illum:0.5), waxing:!!d.waxing };
    }
    var ref=Date.UTC(2000,0,6,18,14,0), syn=29.530588853;
    var days=(fromKey(s).getTime()-ref)/86400000, p=(days/syn)%1; if(p<0)p+=1;
    return { illum:(1-Math.cos(2*Math.PI*p))/2, waxing:p<0.5 };
  }
  function nextNewMoon(fromS){ return pwNextNewMoon(fromS); }

  function analyze(){
    periods=loadPeriods();
    var keys=Object.keys(periods).sort();
    var starts=[];
    for(var i=0;i<keys.length;i++){ if(periods[addDays(keys[i],-1)]===undefined) starts.push(keys[i]); }
    var pLens=[];
    for(var s=0;s<starts.length;s++){
      var len=1, cur=starts[s];
      while(periods[addDays(cur,len)]!==undefined) len++;
      pLens.push(len);
    }
    var cLens=[];
    for(var c=1;c<starts.length;c++) cLens.push(diffDays(starts[c-1],starts[c]));
    function mean(a){ return a.length? a.reduce(function(x,y){return x+y;},0)/a.length : null; }
    var avgC=cLens.length? Math.round(mean(cLens)) : null;
    var avgP=pLens.length? Math.round(mean(pLens)) : null;
    var range=cLens.length? Math.max.apply(null,cLens)-Math.min.apply(null,cLens) : null;
    var regular=cLens.length>=2 && range!==null && range<=9;
    return { starts:starts, avgC:avgC, avgP:avgP, range:range, regular:regular, lastStart: starts.length? starts[starts.length-1] : null };
  }

  function buildPrediction(a){
    var pred={ period:{}, fertile:{}, ovu:null };
    if(a.regular && a.lastStart && a.avgC){
      for(var c=0;c<2;c++){
        var st=addDays(a.lastStart, a.avgC*(c+1));
        for(var d=0; d<(a.avgP||4); d++) pred.period[addDays(st,d)]=true;
        var ovu=addDays(st,-14);
        pred.ovu=pred.ovu||ovu;
        for(var f=-5; f<=1; f++) pred.fertile[addDays(ovu,f)]=true;
      }
    }
    return pred;
  }

  var view=(function(){ var t=new Date(); var m=(t.getFullYear()===2026)?t.getMonth():5; return {y:2026,m:m}; })();
  var selected=null;

  var grid=document.getElementById('pwGrid');
  var calTitle=document.getElementById('pwCalTitle');

  function render(){
    var a=analyze();
    var pred=buildPrediction(a);
    calTitle.textContent=MONTHS[view.m]+" 2026";
    document.getElementById('pwPrev').disabled=(view.m===0);
    document.getElementById('pwNext').disabled=(view.m===11);

    grid.innerHTML="";
    var first=new Date(view.y,view.m,1);
    var startDow=(first.getDay()+6)%7;
    var daysIn=new Date(view.y,view.m+1,0).getDate();
    var tdy=todayKeyC();

    for(var i=0;i<startDow;i++){ var e=document.createElement('div'); e.className='pwc-cell empty'; grid.appendChild(e); }

    for(var d=1;d<=daysIn;d++){
      var ks=key(view.y,view.m,d);
      var cell=document.createElement('div');
      var cls=['pwc-cell'];
      if(ks===tdy) cls.push('today');
      if(periods[ks]!==undefined) cls.push('period');
      else if(pred.period[ks]) cls.push('pred');
      if(pred.fertile[ks] && periods[ks]===undefined) cls.push('fertile');
      if(selected===ks) cls.push('sel');
      cell.className=cls.join(' ');
      cell.setAttribute('data-k',ks);
      cell.textContent=d;
      cell.addEventListener('click', function(e){ selected=e.currentTarget.getAttribute('data-k'); render(); });
      grid.appendChild(cell);
    }
    renderStatus(a);
    renderStats(a);
    renderFlow();
  }

  function renderStats(a){
    document.getElementById('pwSCycle').innerHTML = a.avgC? a.avgC+'<small> дни</small>' : "—";
    document.getElementById('pwSPeriod').innerHTML = a.avgP? a.avgP+'<small> дни</small>' : "—";
    document.getElementById('pwSVar').innerHTML = (a.range!==null)? '±'+a.range+'<small> дни</small>' : "—";
  }

  function fmtDate(s){ var d=fromKey(s); return d.getDate()+" "+MONTHS[d.getMonth()].toLowerCase(); }

  function renderStatus(a){
    var box=document.getElementById('pwStatus'), big=document.getElementById('pwStatusBig'), sub=document.getElementById('pwStatusSub');
    box.className="pwc-status";
    var tdy=todayKeyC();
    if(!a.lastStart){
      big.textContent="Започни да следиш";
      sub.textContent="Докосни дните с менструация в календара. След 2 цикъла ще виждаш и прогноза.";
      return;
    }
    var since=diffDays(a.lastStart, tdy);
    if(since>90){
      box.className="pwc-status care";
      big.textContent="Над 3 месеца без менструация";
      sub.textContent="Това заслужава поглед от акушер-гинеколог или ендокринолог.";
      return;
    }
    if(a.regular){
      var dayInCycle=(since>=0 && since<(a.avgC||35)+10)? (since+1) : null;
      big.textContent = dayInCycle ? ("Ден "+dayInCycle+" от цикъла") : "Цикълът тече";
      var nextStart=addDays(a.lastStart, a.avgC);
      var toNext=diffDays(tdy,nextStart);
      sub.textContent = toNext>=0 ? ("Следваща менструация след около "+toNext+" дни (ориентировъчно).") : "Следващата менструация наближава.";
      return;
    }
    box.className="pwc-status anchor";
    big.textContent="Нередовен ритъм";
    var nm=nextNewMoon(tdy);
    sub.textContent = nm
      ? ("Цикълът варира твърде много за точна прогноза — затова те водим по Луната. Следващо новолуние: "+fmtDate(nm.date)+".")
      : "Цикълът варира твърде много за точна прогноза — затова те водим по лунния ритъм, а не по фалшива дата.";
  }

  function renderFlow(){
    var flow=document.getElementById('pwFlow');
    if(!selected){ flow.classList.remove('show'); return; }
    flow.classList.add('show');
    document.getElementById('pwFlowDate').textContent=fmtDate(selected)+" 2026";
    var cur=periods[selected];
    flow.querySelectorAll('.pwc-fbtn[data-flow]').forEach(function(b){
      b.setAttribute('aria-pressed', b.getAttribute('data-flow')===cur ? "true":"false");
    });
  }

  document.getElementById('pwFlow').addEventListener('click', function(e){
    var b=e.target.closest('.pwc-fbtn'); if(!b) return;
    if(b.id==='pwFlowClear'){ if(selected){ delete periods[selected]; savePeriods(periods); render(); renderDailyNarrative(); } return; }
    var f=b.getAttribute('data-flow');
    if(selected){
      if(periods[selected]===f) delete periods[selected];
      else periods[selected]=f;
      savePeriods(periods); render();
      /* дневният синтез зависи от цикличния сигнал — обнови го веднага */
      renderDailyNarrative();
    }
  });
  document.getElementById('pwPrev').addEventListener('click', function(){ if(view.m>0){ view.m--; selected=null; render(); } });
  document.getElementById('pwNext').addEventListener('click', function(){ if(view.m<11){ view.m++; selected=null; render(); } });

  render();
}

/* ================================================================
   9. ПРОЗРЕНИЯ — лични модели, какво помага, тенденция, наука
   Честен праг: не показва модел, докато няма достатъчно данни.
   ================================================================ */
function computePatterns(){
  var pc=pwPeriodStarts(), starts=pc.starts;
  var symptomLog=pwSafeGet(LSKEY_SYMPTOM_LOG);
  if(symptomLog.length<3 || starts.length<1) return null;

  function bucketFor(date){
    var bestOffset=null;
    for(var i=0;i<starts.length;i++){
      var off=pc.diffDays(date, starts[i]);
      if(bestOffset===null || Math.abs(off)<Math.abs(bestOffset)) bestOffset=off;
    }
    if(bestOffset===null) return "среда на цикъла";
    if(bestOffset>=1 && bestOffset<=7) return "преди менструация";
    if(bestOffset<=0 && bestOffset>=-5) return "по време на менструация";
    return "среда на цикъла";
  }

  var bySymptom={};
  symptomLog.forEach(function(e){
    var b=bucketFor(e.date);
    bySymptom[e.symptom]=bySymptom[e.symptom]||{};
    bySymptom[e.symptom][b]=(bySymptom[e.symptom][b]||0)+1;
  });

  var results=[];
  Object.keys(bySymptom).forEach(function(sym){
    var buckets=bySymptom[sym], total=0;
    Object.keys(buckets).forEach(function(b){ total+=buckets[b]; });
    if(total<3) return;
    var topBucket=null, topCount=0;
    Object.keys(buckets).forEach(function(b){ if(buckets[b]>topCount){ topCount=buckets[b]; topBucket=b; } });
    if(topBucket!=="среда на цикъла" && topCount/total>=0.5){
      results.push({ symptom:sym, bucket:topBucket, count:topCount, total:total });
    }
  });
  return results.length ? results : null;
}

function computeRitualHelp(){
  var ritualLog=pwSafeGet(LSKEY_RITUAL_LOG);
  var symptomLog=pwSafeGet(LSKEY_SYMPTOM_LOG);
  if(ritualLog.length<3) return null;

  var ritualDays={}; ritualLog.forEach(function(e){ ritualDays[e.date]=true; });
  var byDay={}; symptomLog.forEach(function(e){ byDay[e.date]=byDay[e.date]||[]; byDay[e.date].push(e.symptom); });

  var calmWith=0, totalWith=0, calmWithout=0, totalWithout=0;
  Object.keys(byDay).forEach(function(d){
    var hasCalm=byDay[d].indexOf("Спокойствие")>=0;
    if(ritualDays[d]){ totalWith++; if(hasCalm) calmWith++; }
    else { totalWithout++; if(hasCalm) calmWithout++; }
  });
  if(totalWith<3) return null;
  return {
    ritualCount: ritualLog.length,
    pctWith: Math.round(100*calmWith/totalWith),
    pctWithout: totalWithout>0 ? Math.round(100*calmWithout/totalWithout) : null,
    totalWith: totalWith
  };
}

function computeTrend(){
  var pc=pwPeriodStarts(), starts=pc.starts;
  if(starts.length<2) return null;
  var cLens=[];
  for(var i=1;i<starts.length;i++) cLens.push(pc.diffDays(starts[i-1],starts[i]));
  var pLens=[];
  for(var s=0;s<starts.length;s++){
    var len=1, cur=starts[s];
    while(pc.periods[pc.addDays(cur,len)]!==undefined) len++;
    pLens.push(len);
  }
  function mean(a){ var s=0; for(var i=0;i<a.length;i++) s+=a[i]; return a.length? Math.round(s/a.length*10)/10 : null; }
  return { cLens:cLens, pLens:pLens, avgC:mean(cLens), avgP:mean(pLens), cycleCount:starts.length, firstDate:starts[0], lastDate:starts[starts.length-1] };
}

function renderTrendChart(trend){
  var barW=Math.max(9, Math.min(26, 220/trend.cLens.length - 6));
  var maxLen=Math.max.apply(null, trend.cLens.concat([35]));
  var bars="";
  for(var i=0;i<trend.cLens.length;i++){
    var len=trend.cLens[i];
    var h=Math.round((len/maxLen)*68);
    var x=10+i*(barW+6), y=78-h;
    var color=(len>=21 && len<=35) ? "#93c5fd" : "#f2789f";
    bars+='<rect x="'+x+'" y="'+y+'" width="'+barW+'" height="'+h+'" rx="3" fill="'+color+'" opacity="0.85"/>'+
          '<text x="'+(x+barW/2)+'" y="92" font-size="8" fill="#8b93b0" text-anchor="middle">'+len+'</text>';
  }
  var vbW=20+trend.cLens.length*(barW+6);
  var svg='<svg viewBox="0 0 '+vbW+' 98" style="width:100%;height:96px;margin:8px 0">'+bars+'</svg>';
  var stats='<div class="pwi-trend-stats">'+
    '<div><b>'+trend.avgC+'</b><span>ср. дни цикъл</span></div>'+
    '<div><b>'+trend.avgP+'</b><span>ср. дни менстр.</span></div>'+
    '<div><b>'+trend.cycleCount+'</b><span>цикъла</span></div>'+
  '</div>';
  return svg+stats;
}

function buildDoctorSummary(trend){
  return "ЛУНАРА — обобщение на цикъла\n"+
    "Период: "+trend.firstDate+" — "+trend.lastDate+"\n"+
    "Проследени цикли: "+trend.cycleCount+"\n"+
    "Средна дължина на цикъла: "+trend.avgC+" дни\n"+
    "Средна продължителност на менструация: "+trend.avgP+" дни\n"+
    "Дължини на отделните цикли (дни): "+trend.cLens.join(", ")+"\n\n"+
    "Това е обобщение на самоотчетени данни от потребителката. Не е медицинска диагноза.";
}

function renderScienceAccordion(){
  var items=[
    { t:"Защо дишането и почивката влияят на цикъла",
      b:"Хроничният стрес повишава кортизола, който потиска отделянето на GnRH в хипоталамуса — хормонът, който задвижва целия цикъл. По-малко GnRH означава по-нередовна овулация. NSDR и бавното дишане активират блуждаещия нерв и понижават кортизола — измерено в клинични изследвания." },
    { t:"Защо тъмнината вечер има значение",
      b:"В яйчниците има рецептори за мелатонин — хормонът на съня. Той действа като антиоксидант и подкрепя здравето на яйцеклетките. Изкуствената синя светлина вечер потиска мелатонина, затова тъмнината около лягане е повече от навик за сън." },
    { t:"Луната наистина ли влияе на цикъла?",
      b:"По-голямо проучване от 2024 г. (около 3000 жени) намира слаба, непостоянна връзка между лунната светлина и менструалния цикъл — но механизмът е светлинен (циркаден), не гравитационен. Връзката отслабва в съвремието заради изкуственото осветление — затова котвата тук е полезна: връща естествен, постоянен ритъм." },
    { t:"Какво още не е напълно доказано",
      b:"„Циклично хранене“ със семена по фази няма солидна клинична подкрепа като протокол, макар отделните семена да имат хранителна стойност. Не твърдим, че времето на хранене балансира хормони." }
  ];
  var html="";
  for(var i=0;i<items.length;i++){
    html+='<div class="pwi-acc"><button class="pwi-acc-head" aria-expanded="false">'+items[i].t+'<span class="car">⌄</span></button>'+
          '<div class="pwi-acc-body"><p>'+items[i].b+'</p></div></div>';
  }
  return html;
}

function renderInsights(){
  var container=document.getElementById('pwInsightsBody');
  if(!container) return;
  var html="";

  html+='<div class="pwi-section"><div class="pwi-h">Твоите лични модели</div>';
  var patterns=computePatterns();
  if(patterns){
    patterns.slice(0,3).forEach(function(p){
      html+='<div class="pwi-card"><span class="pwi-dot"></span>През последните '+p.total+' пъти, когато си отбелязала <b>'+p.symptom.toLowerCase()+'</b>, това е било най-често <b>'+p.bucket+'</b> ('+p.count+' от '+p.total+').</div>';
    });
  } else {
    html+='<div class="pwi-empty">Продължавай да отбелязваш как се чувстваш в „Днес“ — след няколко записа тук ще видиш дали има модел.</div>';
  }
  html+='</div>';

  html+='<div class="pwi-section"><div class="pwi-h">Какво ти помага</div>';
  var help=computeRitualHelp();
  if(help){
    html+='<div class="pwi-card"><span class="pwi-dot"></span>От '+help.ritualCount+' пъти, когато си пускала дишащия ритуал, в '+help.pctWith+'% от тези дни си отбелязала и „Спокойствие“'+
      (help.pctWithout!==null ? (' — спрямо '+help.pctWithout+'% в дните без ритуал') : '')+'.</div>'+
      '<div class="pwi-caveat">Това не доказва причина и следствие — просто е твоят модел. Ако работи за теб, продължавай.</div>';
  } else {
    html+='<div class="pwi-empty">Пускай ритуала и отбелязвай как се чувстваш — след няколко пъти ще видиш дали има връзка за теб.</div>';
  }
  html+='</div>';

  html+='<div class="pwi-section"><div class="pwi-h">Дългосрочна тенденция</div>';
  var trend=computeTrend();
  if(trend){
    html+=renderTrendChart(trend);
    html+='<button class="pwi-copy" id="pwCopySummary">Копирай обобщение за лекар</button>';
    window._pwTrendSummary=buildDoctorSummary(trend);
  } else {
    html+='<div class="pwi-empty">Нужни са поне 2 логнати цикъла в „Моят цикъл“, за да видиш тенденция.</div>';
  }
  html+='</div>';

  html+='<div class="pwi-section"><div class="pwi-h">Науката зад това</div>'+renderScienceAccordion()+'</div>';

  container.innerHTML=html;

  var copyBtn=document.getElementById('pwCopySummary');
  if(copyBtn) copyBtn.addEventListener('click', function(){
    var text=window._pwTrendSummary||"";
    if(navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(text).then(function(){
        copyBtn.textContent="Копирано ✓";
        setTimeout(function(){ copyBtn.textContent="Копирай обобщение за лекар"; },1800);
      });
    }
  });
  var accHeads=container.querySelectorAll('.pwi-acc-head');
  accHeads.forEach(function(h){
    h.addEventListener('click', function(){
      var body=h.nextElementSibling;
      var open=body.classList.toggle('open');
      h.setAttribute('aria-expanded', open);
    });
  });
}

/* ================================================================
   10. WIRING — ЕДИНСТВЕНОТО top-level изпълнение, най-отдолу.
   Всички var данни и функции по-горе вече са дефинирани, когато
   изпълнението стигне дотук (поправя TypeError от KNOWN_ISSUES.md).
   ================================================================ */
function wire(id,evt,fn){ var el=document.getElementById(id); if(el) el.addEventListener(evt,fn); }
wire('pwCardBtn','click',pwOpen);
wire('pwModalClose','click',pwClose);
(function(){ var o=document.getElementById('pwModal'); if(o) o.addEventListener('click', function(e){ if(e.target===o) pwClose(); }); })();
wire('pwPlanMonthly','click', function(){ selectPlan('monthly'); });
wire('pwPlanYearly','click', function(){ selectPlan('yearly'); });
wire('pwBuyBtn','click',startCheckout);
wire('pwEnterBtn','click',enterModule);
wire('pwTabRitual','click', function(){ switchTab('ritual'); });
wire('pwTabCycle','click', function(){ switchTab('cycle'); });
wire('pwTabInsights','click', function(){ switchTab('insights'); });
wire('pwFab','click',pwOpen);
refreshPwState();

})();
</script>
