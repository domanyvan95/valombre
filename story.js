// Valombre — Mode histoire : données des histoires (une par héros, débloquées dans l'ordre).
// Chaque chapitre est une grande carte explorable (w × h en pixels, tuiles de 16 px) :
//   biome  : décor (plaine, foret, crypte, cendre, forge, citadelle, toundra, caverne, palais)
//   roads  : chemins (listes de points), lm : lieux dessinés (maisons, tentes, ruines…), fires : feux de camp (points de reprise)
//   quests : objectifs dans l'ordre. Types :
//     go      { at, r, hold }            aller à un lieu (et y rester « hold » secondes)
//     defend  { at, r, dur, dens }       tenir la zone pendant dur secondes (le chrono avance seulement dans la zone)
//     kill    { n }                      éliminer n monstres
//     collect { items: [[x,y]…], label } ramasser les objets marqués
//     mini    { at, type, name, hp }     vaincre un mini-boss (apparaît quand on approche)
//     boss    { at, boss, hp }           vaincre un boss (apparaît quand on approche)
//   vt (difficulté) et dens (monstres autour du joueur) montent de quête en quête.
//   intro / outro : scènes (plans avec caméra, acteurs qui se déplacent et texte).
(function (root) {
const W = 2400, H = 1600;
const STORIES = [
{ hero: 'brakk', title: 'Le Serment du Rempart', teaser: "Ancien capitaine de la garde, Brakk revient à Valombre et trouve son pays en flammes.",
  chapters: [
  { title: 'La Plaine en flammes', biome: 'plaine', w: W, h: H, start: [220, 1380], vt: [20, 110], dens: [16, 24],
    roads: [[[100, 1400], [600, 1300], [1100, 900], [1200, 820], [1800, 600], [2300, 300]], [[1200, 820], [1500, 1200], [2050, 1350]], [[1100, 900], [700, 520], [380, 260]]],
    lm: [['house', 1120, 740], ['house', 1270, 730], ['house', 1300, 880], ['house', 1080, 900], ['well', 1200, 820], ['fence', 1040, 800], ['fence', 1360, 800],
         ['tent', 1950, 1290], ['tent', 2100, 1290], ['tent', 2020, 1420], ['cage', 1950, 1300], ['cage', 2080, 1420], ['cage', 2150, 1300], ['cage', 1890, 1400],
         ['stack', 700, 520], ['stack', 520, 380], ['stack', 860, 300], ['ruin', 2250, 260], ['ruin', 2330, 340], ['statue', 600, 1250], ['cart', 1500, 1180]],
    fires: [[220, 1380], [1150, 960], [1900, 1180], [800, 600], [2150, 420]],
    intro: [
      { cam: [220, 1380], actors: [{ s: 'brakk', x: 100, y: 1400, to: [220, 1380] }], fx: 'smoke', text: "Après dix ans de guerre loin de chez lui, Brakk, l'ancien capitaine de la garde, revient enfin à Valombre." },
      { cam: [1200, 820], fx: 'fire', text: "Mais une fumée noire monte au-dessus de Hautepierre, son village natal. Les orcs du Roi Gorvak pillent la plaine." },
      { cam: [220, 1380], actors: [{ s: 'brakk', x: 220, y: 1380, to: [300, 1340] }], text: "Brakk resserre son bouclier. Il avait juré de protéger cette terre. Le serment tient toujours." }],
    quests: [
      { t: 'go', at: [1200, 820], r: 80, text: 'Rejoins le village de Hautepierre' },
      { t: 'defend', at: [1200, 820], r: 120, dur: 100, dens: 34, text: 'Défends la place du village' },
      { t: 'kill', n: 160, text: 'Repousse les pillards dans la plaine' },
      { t: 'collect', items: [[1950, 1300], [2080, 1420], [2150, 1300], [1890, 1400]], label: 'VILLAGEOIS LIBÉRÉ', text: 'Libère les villageois du camp orc' },
      { t: 'mini', at: [2020, 1350], type: 'skel', name: 'Grisnak, le Porte-crâne', text: 'Abats le chef du camp' },
      { t: 'collect', items: [[700, 520], [520, 380], [860, 300]], label: 'RÉSERVES BRÛLÉES', text: 'Incendie les réserves des orcs' },
      { t: 'kill', n: 140, text: 'Chasse les derniers pillards' },
      { t: 'defend', at: [1200, 820], r: 120, dur: 80, dens: 36, text: 'Les orcs reviennent ! Défends de nouveau le village' },
      { t: 'collect', items: [[400, 900], [900, 1450], [1500, 1500]], label: 'COFFRE RETROUVÉ', text: 'Retrouve les coffres cachés des villageois' },
      { t: 'go', at: [2250, 320], r: 90, text: 'Suis la piste des orcs jusqu\'au vieux gué' },
      { t: 'boss', at: [2280, 300], boss: 'b_orc', hp: 2.2, text: 'Affronte Gorvak, le Roi Orc' }],
    outro: [
      { cam: [2250, 320], actors: [{ s: 'brakk', x: 2200, y: 340, to: [2240, 330] }], fx: 'smoke', text: "Gorvak s'effondre. Dans un dernier souffle, il ricane : « Le Maître… a déjà ce qu'il veut… »" },
      { cam: [2250, 320], text: "Sur son corps, Brakk trouve une carte. Une route mène à travers la forêt de Brumesombre, marquée d'un sceau de cendre." }] },

  { title: 'Les Brumes de Brumesombre', biome: 'foret', w: W, h: H, start: [150, 800], vt: [110, 210], dens: [20, 28],
    roads: [[[60, 800], [600, 800], [1000, 700], [1500, 800], [2340, 800]], [[1000, 700], [1300, 320]], [[1500, 800], [1900, 1250]]],
    lm: [['tent', 560, 760], ['tent', 640, 840], ['cart', 600, 700], ['shrine', 1500, 760], ['hut', 1300, 290], ['nest', 1900, 1240], ['nest', 1820, 1170], ['nest', 2010, 1330],
         ['statue', 2300, 740], ['statue', 2300, 860], ['ruin', 900, 1350]],
    fires: [[150, 800], [620, 900], [1350, 380], [1450, 880], [2200, 820]],
    intro: [
      { cam: [150, 800], actors: [{ s: 'brakk', x: 60, y: 800, to: [160, 800] }], fx: 'mist', text: "La forêt de Brumesombre. Ici, même le jour ressemble à la nuit, et les toiles d'araignée pendent comme des rideaux." },
      { cam: [600, 800], text: "Au camp des bûcherons, Brakk apprend qu'une éclaireuse a suivi l'armée du Maître… avant d'être blessée par les araignées." }],
    quests: [
      { t: 'go', at: [600, 800], r: 80, text: 'Rejoins le camp des bûcherons' },
      { t: 'collect', items: [[900, 400], [1000, 1300], [400, 1300], [1300, 1000]], label: 'HERBE DE LUNE', text: "Cueille des herbes de lune pour l'éclaireuse" },
      { t: 'go', at: [1300, 320], r: 70, hold: 3, text: "Retrouve l'éclaireuse dans sa cachette" },
      { t: 'defend', at: [1500, 800], r: 120, dur: 120, dens: 38, text: "Protège l'éclaireuse au sanctuaire pendant qu'elle se soigne" },
      { t: 'kill', n: 200, text: 'Dégage les sentiers infestés' },
      { t: 'mini', at: [1900, 1250], type: 'spider', name: 'Tisseuse, la Mère des araignées', text: 'Détruis la Mère des araignées dans son nid' },
      { t: 'collect', items: [[1820, 1170], [2010, 1330], [1950, 1150]], label: 'COCON DÉTRUIT', text: 'Brûle les cocons du nid' },
      { t: 'kill', n: 150, text: 'Fais face à la meute de la forêt' },
      { t: 'collect', items: [[300, 300], [2100, 300], [700, 1450]], label: 'TOTEM PURIFIÉ', text: 'Purifie les totems corrompus' },
      { t: 'kill', n: 120, text: 'Escorte les bûcherons hors de la forêt' },
      { t: 'go', at: [2300, 800], r: 90, text: 'Gagne la lisière de la forêt' }],
    outro: [
      { cam: [2300, 800], actors: [{ s: 'brakk', x: 2200, y: 800, to: [2290, 800] }], fx: 'mist', text: "L'éclaireuse a parlé : au cimetière maudit, une liche relève les morts pour grossir l'armée du Maître." },
      { cam: [2300, 800], text: "Brakk ne dort pas cette nuit-là. Au loin, des cloches sonnent toutes seules." }] },

  { title: 'Le Cimetière des Murmures', biome: 'crypte', w: W, h: H, start: [200, 1400], vt: [210, 310], dens: [22, 30],
    roads: [[[100, 1450], [700, 1100], [1300, 800], [2000, 420]], [[700, 1100], [400, 500]], [[1300, 800], [1100, 300]], [[1300, 800], [1600, 1300], [2200, 1100]]],
    lm: [['chapel', 700, 1060], ['seal', 400, 500], ['seal', 1100, 300], ['seal', 1600, 1300], ['seal', 2200, 1100], ['mausoleum', 2000, 380],
         ['grave', 500, 900], ['grave', 540, 930], ['grave', 900, 1300], ['grave', 1500, 600], ['grave', 1800, 900], ['grave', 1850, 940], ['statue', 1300, 760]],
    fires: [[200, 1400], [760, 1160], [1250, 860], [1700, 1200], [1900, 520]],
    intro: [
      { cam: [200, 1400], actors: [{ s: 'brakk', x: 100, y: 1450, to: [200, 1400] }], fx: 'mist', text: "Le cimetière des Murmures. Brakk y a enterré ses compagnons d'armes. Ce soir, la terre bouge." },
      { cam: [2000, 400], fx: 'dark', text: "Dans le grand mausolée, Morvane la Liche chante. Quatre sceaux maudits protègent son rituel." }],
    quests: [
      { t: 'go', at: [700, 1100], r: 80, text: 'Atteins la chapelle' },
      { t: 'defend', at: [700, 1100], r: 120, dur: 120, dens: 40, text: 'Tiens la chapelle jusqu\'à l\'aube… ou presque' },
      { t: 'collect', items: [[400, 500], [1100, 300], [1600, 1300], [2200, 1100]], label: 'SCEAU BRISÉ', text: 'Brise les 4 sceaux maudits' },
      { t: 'kill', n: 220, text: 'Renvoie les morts dans leurs tombes' },
      { t: 'mini', at: [1300, 800], type: 'zombie', name: 'Gargouillard, le Zombie géant', text: 'Abats le gardien du cimetière' },
      { t: 'kill', n: 160, text: 'Repousse la marée des morts' },
      { t: 'collect', items: [[300, 1000], [1500, 500], [2250, 1450]], label: 'RELIQUE BÉNIE', text: 'Rassemble les reliques bénies' },
      { t: 'go', at: [700, 1100], r: 70, hold: 5, text: 'Bénis tes armes à la chapelle' },
      { t: 'go', at: [2000, 450], r: 80, text: 'Entre dans le mausolée' },
      { t: 'boss', at: [2000, 400], boss: 'b_lich', hp: 2.4, text: 'Brise le rituel de Morvane la Liche' }],
    outro: [
      { cam: [2000, 420], fx: 'dark', text: "Morvane se dissout en poussière. « Morgrath… le Seigneur des Cendres… veut le cœur de votre dragon… »" },
      { cam: [2000, 420], actors: [{ s: 'brakk', x: 1950, y: 470, to: [2000, 440] }], text: "Draconis, le vieux dragon gardien de Valombre, a disparu depuis des mois. Brakk comprend enfin. Il part vers les Terres de Cendrenoire." }] },

  { title: 'Les Terres de Cendrenoire', biome: 'cendre', w: W, h: H, start: [150, 200], vt: [310, 410], dens: [24, 32],
    roads: [[[60, 200], [700, 400], [1300, 800], [1800, 1000], [2100, 1300]], [[700, 400], [1700, 400]], [[1300, 800], [1000, 1300], [1500, 1450]]],
    lm: [['tent', 650, 360], ['tent', 760, 440], ['tent', 640, 470], ['bridge', 1300, 800], ['tower', 2100, 1250], ['crystal', 1000, 1300], ['crystal', 1700, 400], ['crystal', 1500, 1450],
         ['ruin', 300, 900], ['ruin', 1900, 300], ['statue', 1800, 1000]],
    fires: [[150, 200], [720, 520], [1200, 860], [1650, 1050], [2000, 1150]],
    intro: [
      { cam: [150, 200], actors: [{ s: 'brakk', x: 60, y: 200, to: [160, 210] }], fx: 'ash', text: "Les Terres de Cendrenoire. Il y pleut des cendres, et la lave coule comme des rivières." },
      { cam: [700, 400], text: "Des réfugiés de Valombre ont fui jusqu'ici. Ils sont traqués par les démons de Vexar." }],
    quests: [
      { t: 'go', at: [700, 420], r: 80, text: 'Rejoins le camp des réfugiés' },
      { t: 'defend', at: [700, 420], r: 120, dur: 130, dens: 42, text: 'Protège les réfugiés' },
      { t: 'collect', items: [[1000, 1300], [1700, 400], [1500, 1450]], label: 'CRISTAL DE FEU', text: 'Récupère les cristaux de feu pour réparer le pont' },
      { t: 'go', at: [1300, 800], r: 70, hold: 4, text: 'Répare le pont de pierre' },
      { t: 'kill', n: 240, text: "Traverse le champ de lave sous l'assaut" },
      { t: 'mini', at: [1800, 1000], type: 'wraith', name: 'Hurlevent, le Spectre ancien', text: 'Bannis le Spectre ancien' },
      { t: 'kill', n: 160, text: 'Repousse les démons' },
      { t: 'collect', items: [[400, 1300], [1300, 1450], [2200, 500]], label: 'RÉFUGIÉ SAUVÉ', text: 'Retrouve les réfugiés égarés' },
      { t: 'defend', at: [1300, 800], r: 110, dur: 90, dens: 44, text: 'Garde le pont pendant la traversée' },
      { t: 'go', at: [2100, 1300], r: 90, text: "Monte à la tour d'obsidienne" },
      { t: 'boss', at: [2120, 1250], boss: 'b_demon', hp: 2.5, text: 'Abats Vexar, le Démon ailé' }],
    outro: [
      { cam: [2100, 1300], fx: 'ash', text: "Vexar tombe dans la lave. Du haut de la tour, Brakk aperçoit les cheminées de la Forge-Noire." },
      { cam: [2100, 1300], actors: [{ s: 'brakk', x: 2050, y: 1330, to: [2100, 1300] }], text: "C'est là que Morgrath forge son armée. Pour l'atteindre, il faudra d'abord la briser." }] },

  { title: 'Les Forges de la Guerre', biome: 'forge', w: W, h: H, start: [200, 800], vt: [410, 510], dens: [26, 34],
    roads: [[[80, 800], [700, 800], [1200, 800], [1600, 800], [2250, 800]], [[700, 800], [500, 300]], [[1200, 800], [1100, 1300]], [[1600, 800], [1500, 300]], [[1600, 800], [1900, 1200]]],
    lm: [['forge', 500, 300], ['forge', 1100, 1300], ['forge', 1500, 300], ['forge', 1900, 1200], ['cart', 900, 760], ['cart', 1400, 840], ['crystal', 300, 1300], ['crystal', 2000, 400],
         ['ruin', 700, 760], ['tower', 2250, 760]],
    fires: [[200, 800], [760, 880], [1150, 760], [1650, 880], [2100, 880]],
    intro: [
      { cam: [200, 800], actors: [{ s: 'brakk', x: 80, y: 800, to: [200, 800] }], fx: 'ember', text: "Les mines de la Forge-Noire. Le bruit des marteaux résonne jour et nuit." },
      { cam: [1200, 800], fx: 'ember', text: "Quatre grandes forges crachent armes et armures pour l'armée de Morgrath. Il faut les éteindre." }],
    quests: [
      { t: 'go', at: [700, 800], r: 80, text: 'Force la porte de la fonderie' },
      { t: 'collect', items: [[500, 330], [1100, 1270], [1500, 330], [1900, 1170]], label: 'FORGE SABOTÉE', text: "Sabote les 4 forges de l'armée" },
      { t: 'kill', n: 260, text: 'Détruis la garnison de la mine' },
      { t: 'defend', at: [1200, 800], r: 120, dur: 140, dens: 46, text: "Tiens la galerie pendant qu'elle s'effondre" },
      { t: 'mini', at: [1600, 800], type: 'magma', name: 'Brasier, le Cœur de magma', text: 'Éteins le Cœur de magma' },
      { t: 'kill', n: 180, text: 'Fraye-toi un chemin vers la forge profonde' },
      { t: 'collect', items: [[300, 1450], [1300, 250], [2200, 1450]], label: 'PRISONNIER LIBÉRÉ', text: 'Libère les esclaves des mines' },
      { t: 'kill', n: 140, text: 'Couvre la fuite des prisonniers' },
      { t: 'go', at: [2200, 800], r: 90, text: 'Descends dans la forge profonde' },
      { t: 'boss', at: [2230, 800], boss: 'b_golem', hp: 2.7, text: 'Brise Kronn, le Colosse de la forge' }],
    outro: [
      { cam: [2200, 800], fx: 'ember', text: "Kronn s'écroule et les forges se taisent. Pour la première fois, la mine est silencieuse." },
      { cam: [2200, 800], actors: [{ s: 'brakk', x: 2150, y: 830, to: [2210, 800] }], text: "Un passage secret mène à la Citadelle des Cendres. Là-haut, on entend rugir un dragon enchaîné." }] },

  { title: 'La Citadelle des Cendres', biome: 'citadelle', w: W, h: H, start: [1200, 1500], vt: [510, 620], dens: [28, 36],
    roads: [[[1200, 1560], [1200, 1100], [1200, 700], [1200, 260]], [[1200, 700], [400, 600]], [[1200, 700], [2000, 600]], [[1200, 1100], [600, 1200]], [[1200, 1100], [1800, 1200]]],
    lm: [['gate', 1200, 1100], ['brazier', 1100, 1050], ['brazier', 1300, 1050], ['chain', 400, 600], ['chain', 2000, 600], ['chain', 1200, 420], ['throne', 1200, 200],
         ['statue', 1000, 700], ['statue', 1400, 700], ['brazier', 600, 1200], ['brazier', 1800, 1200], ['ruin', 500, 300], ['ruin', 1900, 300]],
    fires: [[1200, 1500], [1250, 1160], [700, 700], [1700, 700], [1200, 520]],
    intro: [
      { cam: [1200, 1500], actors: [{ s: 'brakk', x: 1200, y: 1560, to: [1200, 1480] }], fx: 'ash', text: "La Citadelle des Cendres. Le repaire de Morgrath, Seigneur des Cendres." },
      { cam: [1200, 400], fx: 'fire', text: "Au sommet, Draconis, le dragon gardien de Valombre, est enchaîné. Morgrath veut arracher son cœur de feu." },
      { cam: [1200, 1500], text: "Brakk n'a plus d'armée, plus de village, plus de compagnons. Il lui reste son bouclier. Et son serment." }],
    quests: [
      { t: 'go', at: [1200, 1120], r: 80, text: 'Atteins la grande porte' },
      { t: 'defend', at: [1200, 1120], r: 130, dur: 150, dens: 48, text: 'Tiens la porte face à la garde de Morgrath' },
      { t: 'kill', n: 260, text: 'Perce les remparts' },
      { t: 'collect', items: [[400, 600], [2000, 600], [1200, 420]], label: 'CHAÎNE BRISÉE', text: 'Brise les chaînes qui retiennent Draconis' },
      { t: 'mini', at: [1200, 700], type: 'knight', name: 'Sire Noirval, le Chevalier noir', text: 'Défie le champion de Morgrath' },
      { t: 'kill', n: 200, text: 'Repousse la dernière légion' },
      { t: 'collect', items: [[600, 1200], [1800, 1200], [1200, 1000]], label: 'BRASERO ÉTEINT', text: 'Éteins les braseros de la garde noire' },
      { t: 'defend', at: [1200, 700], r: 120, dur: 100, dens: 48, text: 'Résiste à la contre-attaque' },
      { t: 'go', at: [1200, 260], r: 90, text: 'Monte jusqu\'à la salle du trône' },
      { t: 'boss', at: [1200, 220], boss: 'f_lord', hp: 2.3, text: 'Affronte Morgrath, le Seigneur des Cendres' }],
    outro: [
      { cam: [1200, 260], fx: 'fire', text: "Morgrath s'effondre et sa couronne roule dans les cendres. Les chaînes de Draconis se brisent dans un fracas." },
      { cam: [1200, 260], actors: [{ s: 'brakk', x: 1150, y: 300, to: [1200, 270] }], text: "Le dragon s'incline devant Brakk, puis s'envole vers Valombre. Derrière lui, les cendres cessent enfin de tomber." },
      { cam: [1200, 1500], text: "Le Rempart a tenu son serment. Mais dans l'ombre, une lame d'argent observe… Kaïa a, elle aussi, une histoire à raconter." }] },
  ] },
{ hero: 'kaia', title: 'Les Lames de Minuit', teaser: 'Kaïa traque la Guilde des Ombres qui a trahi les siens.', chapters: [] },
{ hero: 'orin', title: 'La Flèche du Nord', teaser: "Orin part sur la trace d'un archer légendaire dans les terres gelées.", chapters: [] },
{ hero: 'nyx', title: 'Le Voile des Esprits', teaser: 'Nyx entend les voix des esprits perdus de Valombre.', chapters: [] },
{ hero: 'aldric', title: "La Lumière d'Aube-Claire", teaser: "Aldric doit rallumer la flamme sacrée d'Aube-Claire.", chapters: [] },
{ hero: 'ysolde', title: "Le Cœur de l'Hiver", teaser: 'Ysolde revient à Glacenoire, le royaume qui l’a bannie.', chapters: [] },
{ hero: 'malric', title: 'Le Pacte des Ossements', teaser: 'Malric doit rompre le pacte qui lie son âme aux morts.', chapters: [] },
{ hero: 'hrolf', title: 'La Saga de Hrolf', teaser: 'Hrolf veut rejoindre la grande salle des héros de ses ancêtres.', chapters: [] },
];
// Mise à l'échelle commune : cartes 25 % plus grandes, objectifs plus longs, difficulté qui suit la progression
const SC = 1.25, VT = [[20, 150], [150, 300], [300, 450], [450, 600], [600, 720], [700, 800]];
const sp = p => [Math.round(p[0] * SC), Math.round(p[1] * SC)];
for (const S of STORIES) S.chapters.forEach((C, i) => {
  C.w = Math.round(C.w * SC); C.h = Math.round(C.h * SC); C.start = sp(C.start); C.roads = C.roads.map(r => r.map(sp)); C.lm = C.lm.map(l => [l[0], ...sp([l[1], l[2]])]); C.fires = C.fires.map(sp);
  C.vt = VT[Math.min(i, VT.length - 1)]; C.dens = [C.dens[0] + 2, C.dens[1] + 6];
  for (const q of C.quests) { if (q.at) q.at = sp(q.at); if (q.r) q.r = Math.round(q.r * 1.1); if (q.items) q.items = q.items.map(sp); if (q.t === 'kill') q.n = Math.round(q.n * 1.8 / 10) * 10; if (q.t === 'defend') { q.dur = Math.round(q.dur * 1.3 / 10) * 10; q.dens += 6; } if (q.hp) q.hp *= 1.8; }
  for (const sc of [C.intro || [], C.outro || []]) for (const s of sc) { s.cam = sp(s.cam); for (const a of s.actors || []) { [a.x, a.y] = sp([a.x, a.y]); if (a.to) a.to = sp(a.to); } } });
if (typeof module !== 'undefined' && module.exports) module.exports = STORIES; else root.STORIES = STORIES;
})(this);
