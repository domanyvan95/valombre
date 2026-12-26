/* Valombre — moteur de jeu partagé (serveur + solo). Aucun affichage ici. */
(function (root, f) { if (typeof module === 'object' && module.exports) module.exports = f(); else root.ValCore = f(); })(typeof self !== 'undefined' ? self : this, function () {
'use strict';
const TAU = Math.PI * 2;
const rnd = (a, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const R = Math.round;
// Arène du mode aventure : 1,5× plus grande que l'écran (720×408), la caméra suit le joueur
const AW = 480, AH = 272, ARW = 720, ARH = 408, CX = 360, CY = 212, IN = { x0: 16, x1: 704, y0: 32, y1: 392 }, IN0 = Object.assign({}, IN);

const HEROES = [
  { id: 'brakk', name: 'Brakk', title: 'Le Rempart', role: 'Tank · corps à corps', color: '#ff7a62', hp: 150, speed: 54, dmg: 1, armor: 2, weapon: 'shield', range: 45, stars: { PV: 5, Vitesse: 2, 'Dégâts': 3, 'Portée': 1 },
    passive: 'Peau de pierre : −20 % de dégâts reçus. Tous les 6 coups encaissés, une onde de choc repousse les ennemis.' },
  { id: 'kaia', name: 'Kaïa', title: 'La Lame', role: 'Combattante rapide', color: '#c894f0', hp: 75, speed: 88, dmg: 1.25, armor: 0, weapon: 'dagger', range: 60, stars: { PV: 2, Vitesse: 5, 'Dégâts': 4, 'Portée': 2 },
    passive: "Esquive : 15 % de chances d'éviter un coup. Après une esquive, ses coups sont critiques pendant 1,5 s." },
  { id: 'orin', name: 'Orin', title: "L'Archer runique", role: 'Tireur à distance', color: '#9ad866', hp: 100, speed: 66, dmg: 1.15, armor: 0, weapon: 'arrow', range: 100, stars: { PV: 3, Vitesse: 3, 'Dégâts': 4, 'Portée': 5 },
    passive: 'Œil de faucon : +3 % de critique par niveau (max 60 %) et portée qui grandit à chaque niveau (+40 % au maximum).' },
  { id: 'nyx', name: 'Nyx', title: "L'Invocatrice", role: 'Soutien · invocations', color: '#6ff0ff', hp: 85, speed: 66, dmg: 0.95, armor: 0, weapon: 'wisp', range: 75, stars: { PV: 2, Vitesse: 3, 'Dégâts': 2, 'Portée': 3 },
    passive: "Lien d'âme : chaque ennemi tué peut invoquer un follet temporaire (10 s) qui lui rend 2 PV." },
  { id: 'aldric', name: 'Aldric', title: 'Le Paladin', role: 'Soigneur · corps à corps', color: '#ffe08a', hp: 130, speed: 58, dmg: 1, armor: 1, weapon: 'hammer', range: 55, stars: { PV: 4, Vitesse: 3, 'Dégâts': 3, 'Portée': 1 },
    passive: 'Aura de foi : lui et ses alliés proches régénèrent 1 PV par seconde.', unlock: { world: 'w1', price: 7500 } },
  { id: 'ysolde', name: 'Ysolde', title: 'La Mage de glace', role: 'Contrôle · à distance', color: '#9ad8ff', hp: 80, speed: 64, dmg: 1.1, armor: 0, weapon: 'frost', range: 85, stars: { PV: 2, Vitesse: 3, 'Dégâts': 4, 'Portée': 4 },
    passive: 'Cœur de glace : les ennemis ralentis subissent +25 % de dégâts.', unlock: { world: 'w2', price: 7500 } },
  { id: 'malric', name: 'Malric', title: 'Le Nécromancien', role: 'Invocations · mi-distance', color: '#8aff9a', hp: 85, speed: 62, dmg: 1, armor: 0, weapon: 'souls', range: 80, stars: { PV: 2, Vitesse: 3, 'Dégâts': 3, 'Portée': 3 },
    passive: "Moisson d'âmes : +3 % de dégâts par serviteur squelette actif.", unlock: { world: 'w3', price: 12000 } },
  { id: 'hrolf', name: 'Hrolf', title: 'Le Berserker', role: 'Brute · corps à corps', color: '#ff8a5a', hp: 140, speed: 72, dmg: 1.1, armor: 0, weapon: 'cleave', range: 42, stars: { PV: 5, Vitesse: 4, 'Dégâts': 4, 'Portée': 1 },
    passive: 'Rage : jusqu\'à +80 % de dégâts quand sa vie baisse, et vol de vie sous 30 % de PV.', unlock: { world: 'w3', price: 12000 } },
  { id: 'esteban', name: 'Esteban', title: 'Le Samouraï', role: 'Duelliste · corps à corps', color: '#ff5a4a', hp: 115, speed: 76, dmg: 1.15, armor: 0, weapon: 'e_katana', range: 50, stars: { PV: 3, Vitesse: 4, 'Dégâts': 5, 'Portée': 1 },
    passive: 'Parade : 12 % de chance de bloquer un coup et de riposter tout autour de lui.' },
  { id: 'esclave', name: 'Esclave', title: 'Le Mendiant', role: 'Bagarreur · corps à corps', color: '#c89a5a', hp: 125, speed: 80, dmg: 1, armor: 1, weapon: 'x_chain', range: 46, stars: { PV: 4, Vitesse: 4, 'Dégâts': 3, 'Portée': 2 },
    passive: "Débrouillard : +20 % d'or et il attire les objets de plus loin." },
  { id: 'burger', name: 'Burger', title: 'Le Roi du Fast-Food', role: 'Cuistot · polyvalent', color: '#ff6a3a', hp: 130, speed: 74, dmg: 1.05, armor: 0, weapon: 'f_spatula', range: 56, stars: { PV: 4, Vitesse: 3, 'Dégâts': 4, 'Portée': 3 },
    passive: 'Menu XXL : il régénère 0,5 PV par seconde et chaque niveau gagné lui rend 10 PV.' },
];
const HERO_IDS = HEROES.map(h => h.id);
// Reliques : trouvées dans les coffres de boss (une par joueur)
const RELICS = [
  { id: 'dragon', name: 'Cœur de dragon', ic: '❤️', d: '+30 PV max' }, { id: 'chalice', name: 'Calice doré', ic: '🏆', d: "+40 % d'or ramassé" },
  { id: 'ember', name: 'Bottes de braise', ic: '🔥', d: "L'esquive laisse une traînée de feu" }, { id: 'mirror', name: 'Miroir ancien', ic: '🪞', d: '20 % des projectiles ennemis sont renvoyés' },
  { id: 'hourglass', name: 'Sablier brisé', ic: '⏳', d: "Recharge de l'esquive −40 %" }, { id: 'skull', name: 'Crâne maudit', ic: '💀', d: '+25 % de dégâts, −15 % de PV max' },
  { id: 'totem', name: 'Totem de vie', ic: '🌿', d: 'Soigne 30 % des PV à chaque boss ou mini-boss vaincu' }, { id: 'rune', name: 'Aimant runique', ic: '🧲', d: 'Rayon de ramassage ×2' },
  { id: 'eye', name: 'Œil du chasseur', ic: '👁️', d: '+15 % de portée' }, { id: 'phoenix', name: 'Plume de phénix', ic: '🪶', d: 'Revient une fois à la vie avec tous ses PV' }];
const WEAPONS = {
  shield: { hero: 'brakk', name: 'Bouclier tournant', lv: ['Un bouclier tourne autour de toi.', '+1 bouclier.', 'Plus de dégâts, rayon plus large.', '+1 bouclier.', 'Plus de dégâts, rotation plus rapide.'], evo: "Tourbillon d'acier", evoD: '6 boucliers géants, rotation rapide et recul massif.' , combo: 'armure' },
  dagger: { hero: 'kaia', name: 'Double dague', lv: ["Lance 2 dagues vers l'ennemi le plus proche.", 'Plus de dégâts, cadence accrue.', '+1 dague.', 'Les dagues transpercent un ennemi.', '+1 dague, cadence accrue.'], evo: 'Danse des lames', evoD: 'Des dagues dans les 8 directions, qui traversent tout.' , combo: 'bottes' },
  arrow: { hero: 'orin', name: 'Flèche runique', lv: ["Tire sur l'ennemi le plus proche, traverse 2 cibles.", 'Plus de dégâts.', '+1 flèche, +1 traversée.', 'Plus de dégâts, cadence accrue.', '+1 flèche, +1 traversée.'], evo: 'Pluie runique', evoD: '5 flèches perçantes et une pluie de flèches continue.' , combo: 'trefle' },
  wisp: { hero: 'nyx', name: 'Esprit follet', lv: ['Deux follets tournent et tirent sur les ennemis.', 'Plus de dégâts, cadence accrue.', '+1 follet.', 'Plus de dégâts, cadence accrue.', '+1 follet.'], evo: 'Armée spectrale', evoD: '7 follets dont les tirs traversent 3 ennemis.' , combo: 'aimant' },
  fire: { hero: 'malric', name: 'Feu infernal', lv: ['Lance une boule de feu qui explose.', 'Plus de dégâts.', '+1 boule, explosion plus large.', 'Plus de dégâts.', '+1 boule.'], evo: 'Météore', evoD: 'Boules de feu géantes : +2 boules et explosions immenses.', combo: 'zone' },
  bolt: { hero: 'aldric', name: 'Foudre céleste', lv: ['La foudre frappe 2 ennemis au hasard.', '+1 éclair, plus de dégâts.', '+1 éclair.', '+1 éclair, plus de dégâts.', '+1 éclair, cadence accrue.'], evo: 'Tempête', evoD: 'Deux fois plus d’éclairs, plus forts et plus fréquents.', combo: 'sablier' },
  aura: { hero: 'nyx', name: 'Voile spectral', lv: ['Une aura blesse les ennemis proches.', 'Aura plus large.', 'Plus de dégâts.', 'Aura plus large.', 'Plus de dégâts, aura plus large.'], evo: 'Sanctuaire', evoD: 'Aura immense et brûlante qui te soigne.', combo: 'regen' },
  axe: { hero: 'hrolf', name: 'Hache tournoyante', lv: ['Lance une hache en cloche qui traverse tout.', '+1 hache.', 'Plus de dégâts.', '+1 hache.', 'Plus de dégâts, cadence accrue.'], evo: 'Hache du Titan', evoD: 'Haches géantes, deux fois plus nombreuses.', combo: 'force' },
  hammer: { hero: 'aldric', name: 'Marteau sacré', lv: ['Une onde sacrée frappe autour de toi et soigne les alliés proches.', 'Plus de dégâts.', 'Onde plus large, plus de soin.', 'Cadence accrue.', 'Plus de dégâts et de soin.'], evo: 'Jugement divin', evoD: 'Ondes immenses, gros soins et foudre sacrée sur 3 ennemis.', combo: 'coeur' },
  frost: { hero: 'ysolde', name: 'Éclat de givre', lv: ["Tire un éclat qui blesse et ralentit l'ennemi le plus proche.", 'Plus de dégâts.', '+1 éclat.', 'Les éclats traversent un ennemi.', '+1 éclat, cadence accrue.'], evo: 'Blizzard', evoD: 'Tempête de neige autour de toi : ralentit et blesse tout.', combo: 'sablier' },
  whip: { hero: 'ysolde', col: '#bfefff', slow: 1, name: 'Fouet de givre', lv: ['Un coup de fouet devant toi.', 'Plus de dégâts.', 'Frappe aussi derrière toi.', 'Plus de dégâts, fouet plus long.', 'Plus de dégâts, cadence accrue.'], evo: 'Fouet sanglant', evoD: 'Fouet immense des deux côtés : chaque ennemi touché te soigne.', combo: 'coeur' },
  bomb: { hero: 'kaia', name: 'Bombe fumigène', lv: ['Lance une bombe qui explose sur les ennemis.', 'Plus de dégâts.', '+1 bombe, explosion plus large.', 'Plus de dégâts.', '+1 bombe.'], evo: 'Bombardement', evoD: '6 bombes géantes en cercle autour de toi.', combo: 'zone' },
  boomerang: { hero: 'brakk', name: 'Écu ricochet', lv: ["Un écu part vers l'ennemi le plus proche et revient, en touchant tout à l'aller et au retour.", 'Plus de dégâts.', '+1 écu.', 'Plus de dégâts, plus rapide.', '+1 écu.'], evo: "Lune d'argent", evoD: '4 grands boomerangs rapides qui frappent fort.', combo: 'bottes' },
  souls: { hero: 'malric', name: 'Âmes errantes', lv: ['Invoque des squelettes serviteurs qui attaquent les ennemis proches.', '+1 serviteur.', 'Plus de dégâts, invocation plus rapide.', '+1 serviteur.', '+1 serviteur, plus de dégâts.'], evo: 'Légion des morts', evoD: "Jusqu'à 9 serviteurs qui explosent en disparaissant.", combo: 'regen' },
  cleave: { hero: 'hrolf', name: 'Hache double', lv: ['Un grand coup de hache en arc devant toi.', 'Plus de dégâts.', 'Arc plus large.', 'Plus de dégâts, plus rapide.', 'Plus de dégâts, arc plus large.'], evo: 'Tourbillon sanglant', evoD: 'Tourbillon tout autour de toi qui te soigne à chaque ennemi touché.', combo: 'force' },
  chain: { hero: 'orin', name: "Rune d'éclair", lv: ["Un éclair frappe l'ennemi le plus proche puis rebondit sur 2 autres.", '+1 rebond.', 'Plus de dégâts.', '+1 rebond.', '+1 rebond, plus de dégâts.'], evo: 'Orage en chaîne', evoD: 'Deux chaînes qui rebondissent 10 fois.', combo: 'trefle' },
};
// Boutique : améliorations permanentes achetées avec l'or (hero: 1 = propre à chaque héros, sinon pour tout le compte)
// Sorts propres à chaque héros : chaque héros a 6 sorts (son arme de départ + 5). Les variantes reprennent le comportement
// d'une arme de base (base) avec leur nom, leur couleur (col), leur projectile (spr) et leurs effets : dm (dégâts), cm (recharge),
// slow (ralentit), poison (dégâts par seconde pendant 3 s), leech (soigne à chaque coup), hm (soin des ondes), kb (recul).
const LVT = {
  dagger: (n, ns) => ['Plus de dégâts, cadence accrue.', `+1 ${n}.`, `Les ${ns} transpercent un ennemi.`, `+1 ${n}, cadence accrue.`],
  arrow: (n) => ['Plus de dégâts.', `+1 ${n}, +1 traversée.`, 'Plus de dégâts, cadence accrue.', `+1 ${n}, +1 traversée.`],
  fire: (n) => ['Plus de dégâts.', `+1 ${n}, explosion plus large.`, 'Plus de dégâts.', `+1 ${n}.`],
  bomb: (n) => ['Plus de dégâts.', `+1 ${n}, explosion plus large.`, 'Plus de dégâts.', `+1 ${n}.`],
  bolt: (n) => [`+1 ${n}, plus de dégâts.`, `+1 ${n}.`, `+1 ${n}, plus de dégâts.`, `+1 ${n}, cadence accrue.`],
  hammer: () => ['Plus de dégâts.', 'Onde plus large.', 'Cadence accrue.', 'Plus de dégâts.'],
  frost: (n, ns) => ['Plus de dégâts.', `+1 ${n}.`, `Les ${ns} traversent un ennemi.`, `+1 ${n}, cadence accrue.`],
  cleave: () => ['Plus de dégâts.', 'Arc plus large.', 'Plus de dégâts, plus rapide.', 'Plus de dégâts, arc plus large.'],
  boomerang: (n) => ['Plus de dégâts.', `+1 ${n}.`, 'Plus de dégâts, plus rapide.', `+1 ${n}.`],
  chain: () => ['+1 rebond.', 'Plus de dégâts.', '+1 rebond.', '+1 rebond, plus de dégâts.'],
};
const PIMG = { dagger: 'dagger', arrow: 'arrow', fire: 'fire', bomb: 'bomb', frost: 'ice', boomerang: 'boomer' };
const HVAR = [
  ['b_quake', 'brakk', 'hammer', 'Frappe tellurique', "Tu frappes le sol : une onde repousse les ennemis autour de toi.", '', '', { col: '#d8a868', dm: 1.15, hm: 0, kb: 1.6 }, 'Séisme', 'Ondes immenses qui secouent tout autour de toi.'],
  ['b_bash', 'brakk', 'cleave', 'Coup de bouclier', 'Un coup de bouclier en arc devant toi, qui repousse fort.', '', '', { col: '#a8c8f0', dm: .9, cm: .9, kb: 1.7 }, "Mur d'acier", 'Coup de bouclier tout autour de toi, qui te soigne.'],
  ['b_mortar', 'brakk', 'bomb', 'Mortier de pierre', 'Lance un rocher qui écrase les ennemis.', 'rocher', 'rochers', { col: '#b0b0b8', dm: 1.1, cm: 1.05 }, 'Avalanche', 'Six rochers géants retombent autour de toi.'],
  ['b_lance', 'brakk', 'arrow', 'Lance de garde', 'Projette une lance qui traverse les ennemis.', 'lance', 'lances', { col: '#e0e8f8', dm: 1.25, cm: 1.2 }, 'Phalange', '5 lances perçantes et une pluie de javelots.'],
  ['k_shuriken', 'kaia', 'boomerang', 'Shuriken', "Un shuriken part vers l'ennemi et revient en coupant tout.", 'shuriken', 'shurikens', { col: '#d0d0f0' }, 'Tempête de lames', '4 grands shurikens qui fauchent tout.'],
  ['k_poison', 'kaia', 'arrow', 'Dard empoisonné', "Lance un dard qui traverse et empoisonne les ennemis.", 'dard', 'dards', { col: '#7cf08a', dm: .7, poison: 4 }, 'Venin mortel', '5 dards au poison foudroyant.'],
  ['k_shadow', 'kaia', 'cleave', "Lame d'ombre", 'Une entaille rapide en arc devant toi.', '', '', { col: '#a878ff', dm: .8, cm: .7 }, 'Croissant noir', "Entaille d'ombre tout autour de toi, qui te soigne."],
  ['k_strike', 'kaia', 'bolt', "Frappe de l'ombre", "Tu surgis de l'ombre et frappes 2 ennemis au hasard.", 'frappe', 'frappes', { col: '#b080ff', dm: .85 }, 'Mille ombres', 'Deux fois plus de frappes, plus fortes et plus fréquentes.'],
  ['o_explo', 'orin', 'fire', 'Flèche explosive', 'Tire une flèche qui explose à l’impact.', 'flèche', 'flèches', { col: '#ffa050', spr: 'arrow', dm: .85 }, 'Barrage', 'Salve de flèches aux explosions immenses.'],
  ['o_rain', 'orin', 'bolt', 'Pluie de flèches', 'Des flèches tombent du ciel sur 2 ennemis au hasard.', 'flèche', 'flèches', { fx: 'rain', spr: 'arrow', col: '#9ad8ff' }, 'Déluge', 'Deux fois plus de flèches, plus fortes et plus fréquentes.'],
  ['o_frost', 'orin', 'frost', 'Flèche de givre', "Tire une flèche qui blesse et ralentit l'ennemi.", 'flèche', 'flèches', { col: '#8ae0ff', spr: 'arrow', dm: 1.1 }, 'Hiver du Nord', 'Tempête de givre autour de toi.'],
  ['o_rune', 'orin', 'hammer', 'Cercle runique', 'Un cercle de runes éclate autour de toi.', '', '', { col: '#7ad0ff', hm: 0 }, 'Runes anciennes', 'Cercles immenses et éclairs runiques.'],
  ['n_orb', 'nyx', 'fire', 'Orbe spectral', "Lance un orbe d'esprit qui explose.", 'orbe', 'orbes', { col: '#c090ff' }, 'Nova spectrale', 'Orbes géants aux explosions immenses.'],
  ['n_chain', 'nyx', 'chain', "Lien d'âmes", 'Un lien spirituel frappe un ennemi puis rebondit sur 2 autres.', '', '', { col: '#ff90e0' }, 'Toile des âmes', 'Deux liens qui rebondissent sur 10 ennemis.'],
  ['n_curse', 'nyx', 'frost', 'Malédiction', "Lance un sort qui maudit l'ennemi : il ralentit et souffre.", 'sort', 'sorts', { col: '#a070ff', dm: .8, poison: 4 }, 'Grand Voile', 'Brume maudite autour de toi.'],
  ['n_echo', 'nyx', 'hammer', 'Écho des esprits', 'Une onde d’esprits frappe autour de toi et soigne un peu.', '', '', { col: '#d8b8ff', hm: .5 }, 'Chœur des morts', 'Ondes immenses et esprits vengeurs.'],
  ['a_spear', 'aldric', 'arrow', 'Lance de lumière', 'Une lance de lumière traverse les ennemis.', 'lance', 'lances', { col: '#ffe890', dm: 1.1 }, 'Lances célestes', '5 lances perçantes et une pluie de lumière.'],
  ['a_smite', 'aldric', 'cleave', 'Frappe bénie', 'Un coup béni en arc devant toi, qui te soigne un peu.', '', '', { col: '#fff0a0', leech: 1 }, 'Colère sainte', 'Frappe bénie tout autour de toi.'],
  ['a_cross', 'aldric', 'boomerang', 'Croix sacrée', "Une croix part vers l'ennemi et revient.", 'croix', 'croix', { col: '#ffd860' }, "Croix de l'Aube", '4 grandes croix qui tournent autour de toi.'],
  ['a_sun', 'aldric', 'fire', 'Soleil ardent', 'Lance un éclat de soleil qui explose.', 'éclat', 'éclats', { col: '#ffe060' }, 'Midi éternel', 'Éclats géants aux explosions immenses.'],
  ['y_shard', 'ysolde', 'dagger', "Pluie d'éclats", 'Lance des éclats de glace qui ralentissent.', 'éclat', 'éclats', { col: '#a8e8ff', slow: 1, dm: .75 }, 'Tempête de cristal', 'Des éclats dans les 8 directions.'],
  ['y_nova', 'ysolde', 'hammer', 'Nova de glace', 'Une onde de froid frappe et ralentit autour de toi.', '', '', { col: '#bff0ff', hm: 0, slow: 1.5 }, 'Zéro absolu', 'Ondes de froid immenses.'],
  ['y_comet', 'ysolde', 'bomb', 'Comète gelée', 'Lance une comète de glace qui explose et ralentit.', 'comète', 'comètes', { col: '#9ae0ff', slow: 1.5 }, 'Pluie de comètes', 'Six comètes géantes autour de toi.'],
  ['y_ray', 'ysolde', 'chain', 'Rayon glacial', 'Un rayon de givre frappe un ennemi puis rebondit sur 2 autres.', '', '', { col: '#c8f4ff', slow: 1, dm: .8 }, 'Prisme de glace', 'Deux rayons qui rebondissent sur 10 ennemis.'],
  ['m_bone', 'malric', 'dagger', "Éclats d'os", "Lance des éclats d'os vers l'ennemi le plus proche.", 'éclat', 'éclats', { col: '#f0e8d0' }, 'Ossuaire', "Des éclats d'os dans les 8 directions."],
  ['m_drain', 'malric', 'chain', 'Drain de vie', "Aspire la vie d'un ennemi puis de 2 autres, et te soigne.", '', '', { col: '#8aff9a', leech: 1, dm: .9 }, 'Festin des âmes', 'Deux drains qui rebondissent sur 10 ennemis.'],
  ['m_plague', 'malric', 'bomb', 'Fiole de peste', 'Lance une fiole qui explose et empoisonne.', 'fiole', 'fioles', { col: '#9ad04a', dm: .8, poison: 6 }, 'Grande Peste', 'Six fioles géantes autour de toi.'],
  ['m_scythe', 'malric', 'cleave', 'Faux des morts', 'Un coup de faux en arc devant toi.', '', '', { col: '#8aff9a' }, 'Moisson', 'Coup de faux tout autour de toi, qui te soigne.'],
  ['h_throw', 'hrolf', 'boomerang', 'Hache de jet', 'Lance une hache qui revient comme un boomerang.', 'hache', 'haches', { spr: 'axe', col: '#e0b070', dm: .95 }, 'Tempête de haches', '4 grandes haches qui tournent autour de toi.'],
  ['h_roar', 'hrolf', 'hammer', 'Cri de guerre', 'Un cri terrible blesse et repousse les ennemis autour de toi.', '', '', { col: '#ff7050', hm: 0, kb: 1.5 }, 'Cri du Ragnarök', 'Un cri immense accompagné de la foudre.'],
  ['h_thunder', 'hrolf', 'bolt', 'Marteau du tonnerre', 'La foudre de tes ancêtres frappe 2 ennemis au hasard.', 'éclair', 'éclairs', { col: '#a8d8ff', dm: 1.1 }, 'Colère du ciel', "Deux fois plus d'éclairs, plus forts et plus fréquents."],
  ['h_spear', 'hrolf', 'arrow', 'Javelot', 'Lance un javelot qui transperce les ennemis.', 'javelot', 'javelots', { col: '#d8b080', dm: 1.3, cm: 1.25 }, 'Pluie de javelots', '5 javelots et une pluie de lances.'],
  ['e_katana', 'esteban', 'cleave', 'Coup de katana', 'Une entaille rapide en arc devant toi.', '', '', { col: '#f0f6ff', dm: 1.05, cm: .85 }, 'Iaijutsu', 'Entaille éclair tout autour de toi, qui te soigne.'],
  ['e_wind', 'esteban', 'arrow', 'Lame de vent', 'Une vague tranchante qui traverse les ennemis.', 'lame', 'lames', { col: '#d8fff4', spr: 'ice', dm: 1.1 }, 'Tornade', '5 lames de vent qui fauchent tout.'],
  ['e_flash', 'esteban', 'bolt', "Pas de l'éclair", 'Tu frappes en un éclair 2 ennemis au hasard.', 'frappe', 'frappes', { col: '#fff0a0', dm: .9 }, 'Foudre du ciel', 'Deux fois plus de frappes, plus fortes et plus fréquentes.'],
  ['e_sakura', 'esteban', 'hammer', 'Tempête de sakura', 'Une onde de pétales blesse et repousse les ennemis autour de toi.', '', '', { col: '#ffb0d0', hm: 0, kb: 1.4 }, 'Hanami', 'Ondes immenses de pétales tranchants.'],
  ['e_kunai', 'esteban', 'arrow', 'Kunaï', 'Lance des kunaïs à toute vitesse.', 'kunaï', 'kunaïs', { col: '#c8ccd8', spr: 'dagger', dm: .75, cm: .7 }, 'Pluie de kunaïs', 'Une rafale de kunaïs dans toutes les directions.'],
  ['e_dragon', 'esteban', 'fire', 'Souffle du dragon', "Une boule de feu qui explose à l'impact.", 'boule', 'boules', { col: '#ff6a3a', dm: 1.05 }, 'Dragon céleste', 'Boules de feu géantes aux explosions immenses.'],
  ['x_chain', 'esclave', 'cleave', 'Coup de chaîne', 'Il fait claquer sa chaîne brisée en arc devant lui.', '', '', { col: '#c8c0b0', cm: .95, kb: 1.3 }, 'Chaîne de fer', 'La chaîne tournoie tout autour de toi et te soigne.'],
  ['x_bowl', 'esclave', 'boomerang', 'Bol de mendiant', 'Lance son vieux bol qui revient en frappant tout.', 'bol', 'bols', { col: '#c89060' }, 'Bols tournoyants', '4 grands bols qui tournent autour de toi.'],
  ['x_can', 'esclave', 'bomb', 'Canette cabossée', 'Lance une canette qui éclate sur les ennemis.', 'canette', 'canettes', { col: '#e05a4a' }, 'Pluie de canettes', 'Six canettes géantes retombent autour de toi.'],
  ['x_rats', 'esclave', 'chain', 'Rats affamés', 'Un rat mord un ennemi puis bondit sur 2 autres.', '', '', { col: '#b0988a', dm: .85, poison: 3 }, 'Nuée de rats', 'Deux nuées qui bondissent sur 10 ennemis.'],
  ['x_stink', 'esclave', 'hammer', 'Odeur insoutenable', 'Une onde puante blesse et ralentit les ennemis autour de toi.', '', '', { col: '#b8e050', hm: 0, slow: 1 }, 'Nuage pestilentiel', 'Ondes immenses qui empoisonnent.'],
  ['f_spatula', 'burger', 'cleave', 'Coup de spatule', 'Un grand coup de spatule en arc devant toi.', '', '', { col: '#e8eef4', kb: 1.4 }, 'Spatule du Chef', 'La spatule tourne tout autour de toi et te soigne.'],
  ['f_fries', 'burger', 'dagger', 'Frites volantes', "Lance des frites croustillantes vers l'ennemi le plus proche.", 'frite', 'frites', { col: '#ffd860', dm: .8 }, 'Pluie de frites', 'Des frites dans les 8 directions.'],
  ['f_ketchup', 'burger', 'bomb', 'Bombe de ketchup', 'Lance une bombe de ketchup qui éclate et colle les ennemis.', 'bombe', 'bombes', { col: '#e8281e', slow: 1 }, 'Déluge de sauce', 'Six bombes de sauce géantes retombent autour de toi.'],
  ['f_rings', 'burger', 'boomerang', "Rondelles d'oignon", "Une rondelle d'oignon part vers l'ennemi et revient.", 'rondelle', 'rondelles', { col: '#f0c070' }, 'Anneaux dorés', '4 grandes rondelles qui tournent autour de toi.'],
  ['f_soda', 'burger', 'frost', 'Soda glacé', "Lance un jet de soda glacé qui blesse et ralentit l'ennemi.", 'jet', 'jets', { col: '#8ad8ff', spr: 'ice', dm: .95 }, 'Tempête de glaçons', 'Tempête de glaçons autour de toi.'],
  ['f_grill', 'burger', 'fire', 'Steak brûlant', "Lance un steak grillé qui explose à l'impact.", 'steak', 'steaks', { col: '#ff7a30' }, 'Barbecue géant', 'Steaks géants aux explosions immenses.'],
  ['x_coin', 'esclave', 'dagger', 'Pièces volées', "Lance des piécettes vers l'ennemi le plus proche.", 'pièce', 'pièces', { col: '#ffd860', dm: .8 }, 'Fortune du mendiant', 'Des pièces dans les 8 directions.'],
];
for (const [id, hero, base, name, d, n, ns, o, evo, evoD] of HVAR)
  WEAPONS[id] = Object.assign({ hero, base, name, lv: [d, ...LVT[base](n, ns)], evo, evoD, combo: WEAPONS[base].combo }, o);
// Sort spécial de chaque héros (touche E ou bouton SORT), avec son temps de recharge en secondes
const SKILLS = {
  brakk: { name: 'Charge du Rempart', d: 'Fonce droit devant, invulnérable, en écrasant et repoussant tout sur ton passage.', cd: 12 },
  kaia: { name: 'Danse des ombres', d: 'Deviens insaisissable 2 s : tous tes coups sont critiques pendant 5 s.', cd: 15 },
  orin: { name: 'Salve runique', d: '24 flèches perçantes partent dans toutes les directions.', cd: 12 },
  nyx: { name: "Tempête d'esprits", d: 'Invoque 6 follets pendant 12 s et te soigne.', cd: 18 },
  aldric: { name: 'Lumière divine', d: 'Soigne toute ton équipe de 40 % et frappe les ennemis proches.', cd: 25 },
  ysolde: { name: 'Hiver éternel', d: 'Gèle sur place tous les ennemis autour de toi pendant 3 s.', cd: 20 },
  malric: { name: 'Armée des morts', d: 'Relève 5 squelettes serviteurs d’un coup.', cd: 20 },
  hrolf: { name: 'Fureur berserk', d: '7 s de rage : +50 % de dégâts, +30 % de vitesse et vol de vie.', cd: 18 },
  burger: { name: 'Menu Maxi', d: 'Il dévore un menu : il récupère 25 % de ses PV, gagne +50 % de dégâts pendant 5 s et lance des frites tout autour.', cd: 20 },
  esclave: { name: 'Chaînes brisées', d: 'Il fait tournoyer ses chaînes : tout autour de lui est frappé et repoussé, et il récupère 15 % de ses PV.', cd: 15 },
  esteban: { name: 'Mille coupes', d: 'Intouchable un instant, tu tranches les 10 ennemis les plus proches.', cd: 14 },
};
// Compagnons : achetés en boutique, un seul à la fois. Chacun a 4 bonus, un par monde ; le bonus d'un monde monte
// de niveau (0 à 10) avec les monstres tués dans ce monde quand le compagnon est équipé (seuils PET_XP).
const PET_XP = [0, 100, 250, 500, 900, 1500, 2300, 3300, 4600, 6200, 8000];
const PETS = [
  { id: 'pup', name: 'Louveteau', price: 6000, melee: true, d: 'Un jeune loup fidèle qui mord les ennemis proches.', b: [['dmg', 2], ['spd', 1], ['hp', 3], ['crit', .5]] },
  { id: 'owl', name: 'Chouette', price: 7500, pj: 'arrow', d: 'Elle repère le butin de loin et lance des plumes.', b: [['xp', 2], ['magnet', 5], ['range', 1.5], ['cd', 1]] },
  { id: 'cat', name: 'Chat noir', price: 9000, melee: true, d: 'Il porte chance… à son maître seulement.', b: [['gold', 3], ['crit', .6], ['regen', .05], ['spd', 1]] },
  { id: 'turtle', name: 'Tortue', price: 9000, pj: 'ice', d: 'Lente mais solide, elle te protège et crache des bulles.', b: [['hp', 4], ['armor', .2], ['regen', .06], ['hp', 4]] },
  { id: 'fox', name: 'Renard de feu', price: 12000, pj: 'fire', d: 'Rapide et malin, il crache de petites flammes.', b: [['spd', 1.2], ['dmg', 2], ['cd', 1], ['gold', 3]] },
  { id: 'drake', name: 'Dragonnet', price: 15000, pj: 'fire', d: 'Un bébé dragon qui crache des boules de feu.', b: [['dmg', 2.5], ['area', 2], ['crit', .6], ['dmg', 2.5]] },
];
const PET_STAT = { dmg: '% de dégâts', spd: '% de vitesse', hp: ' PV max', crit: '% de critique', xp: "% d'expérience", magnet: '% de ramassage', range: '% de portée', cd: '% de recharge en moins', gold: "% d'or", regen: ' PV par seconde', armor: " d'armure", area: '% de zone' };
const petLevel = k => { let l = 0; while (l < 10 && (k | 0) >= PET_XP[l + 1]) l++; return l; };
const SHOP = {
  hp: { hero: 1, name: 'Vitalité', d: '+10 PV max', max: 5, cost: [750, 1500, 2700, 4200, 6000] },
  dmg: { hero: 1, name: 'Puissance', d: '+5 % de dégâts', max: 5, cost: [900, 1800, 3000, 4500, 6750] },
  spd: { hero: 1, name: 'Agilité', d: '+3 % de vitesse', max: 5, cost: [600, 1200, 2100, 3300, 4800] },
  regen: { hero: 1, name: 'Régénération', d: '+0,15 PV par seconde', max: 3, cost: [1500, 3000, 5250] },
  magnet: { hero: 1, name: 'Attraction', d: '+15 % de rayon de ramassage', max: 3, cost: [600, 1350, 2400] },
  crit: { hero: 1, name: 'Précision', d: '+2 % de coups critiques', max: 5, cost: [900, 1800, 3000, 4500, 6300] },
  armor: { hero: 1, name: 'Endurance', d: '+1 armure', max: 3, cost: [2250, 4500, 7500] },
  xp: { name: 'Sagesse', d: "+5 % d'expérience", max: 5, cost: [1200, 2400, 3900, 5700, 7800] },
  gold: { name: 'Fortune', d: "+10 % d'or gagné", max: 5, cost: [900, 1800, 3000, 4500, 6300] },
  reroll: { name: 'Marchandage', d: '−15 % sur le prix des relances payantes', max: 3, cost: [1800, 3600, 6000] },
  revive: { name: 'Seconde chance', d: 'Te relever seul une fois par partie', max: 1, cost: [9000] },
};
function cleanMeta(m) { const o = {}; for (const k in SHOP) { const v = Math.floor(+(m && m[k]) || 0); o[k] = Math.max(0, Math.min(SHOP[k].max, v)); } o.mast = Math.max(1, Math.min(10, Math.floor(+(m && m.mast) || 1))); o.pet = m && m.pet && PETS.some(x => x.id === m.pet.id) ? { id: m.pet.id, lv: [0, 1, 2, 3].map(i => Math.max(0, Math.min(10, Math.floor(+(m.pet.lv || [])[i] || 0)))) } : null; return o; }
// Maîtrise des héros : XP cumulée par héros -> niveau 1 à 10, avec bonus
const MAST_XP = [0, 100, 250, 450, 700, 1000, 1400, 1900, 2500, 3200];
const mastLevel = xp => { let l = 1; for (let i = 1; i < MAST_XP.length; i++) if (xp >= MAST_XP[i]) l = i + 1; return l; };
const MAST_BONUS = [[2, '+3 % de dégâts'], [3, '+10 PV max'], [4, '+3 % de vitesse'], [5, '+5 % de portée'], [6, '+3 % de dégâts'], [7, '+10 PV max'], [8, "+5 % d'expérience"], [9, '+4 % de dégâts'], [10, 'Titre « Maître » et relances −20 %']];
const PASSIVES = {
  coeur: { name: 'Cœur de chêne', d: '+20 PV max et soigne 20 PV.' },
  force: { name: 'Pierre de force', d: '+10 % de dégâts.' },
  bottes: { name: 'Bottes de vent', d: '+8 % de vitesse.' },
  sablier: { name: 'Sablier', d: '−7 % de temps de recharge.' },
  aimant: { name: 'Aimant', d: '+35 % de rayon pour attirer les objets.' },
  trefle: { name: 'Trèfle', d: '+4 % de chances de critique.' },
  armure: { name: 'Cotte de mailles', d: '+1 armure (réduit chaque coup).' },
  regen: { name: 'Fiole de vie', d: 'Régénère 0,4 PV par seconde.' },
  zone: { name: 'Grimoire', d: '+10 % de zone et +6 % de portée pour toutes les armes.' },
};
const ETYPES = {
  slime: { hp: 9, spd: 26, dmg: 3, xp: 1, r: 6, col: '#7bd65a', h: 10 },
  goblin: { hp: 18, spd: 38, dmg: 5, xp: 2, r: 6, col: '#8fd05a', h: 13 },
  bat: { hp: 8, spd: 58, dmg: 3, xp: 1, r: 5, col: '#a070c0', h: 7 },
  skel: { hp: 32, spd: 33, dmg: 7, xp: 3, r: 6, col: '#e8e4d4', h: 13 },
  orc: { hp: 85, spd: 27, dmg: 10, xp: 7, r: 8, col: '#6fa04a', h: 15, kbRes: .45 },
  // Terres de Cendrenoire
  ashgob: { hp: 12, spd: 32, dmg: 4, xp: 1, r: 6, col: '#8a8490', h: 13 },
  imp: { hp: 9, spd: 60, dmg: 3, xp: 1, r: 5, col: '#ff6a20', h: 9, fly: true },
  hound: { hp: 16, spd: 64, dmg: 5, xp: 2, r: 6, col: '#ff8a30', h: 11 },
  wraith: { hp: 30, spd: 36, dmg: 7, xp: 3, r: 6, col: '#6a6a88', h: 13, fly: true },
  warorc: { hp: 95, spd: 27, dmg: 11, xp: 7, r: 8, col: '#4a5a4a', h: 15, kbRes: .4 },
  troll: { hp: 190, spd: 22, dmg: 15, xp: 12, r: 9, col: '#6a6458', h: 17, kbRes: .25 },
  // nouvelles zones
  wolf: { hp: 14, spd: 58, dmg: 4, xp: 2, r: 6, col: '#8a8a90', h: 10 },
  spider: { hp: 11, spd: 46, dmg: 4, xp: 1, r: 6, col: '#4a2a4a', h: 9 },
  zombie: { hp: 34, spd: 24, dmg: 7, xp: 3, r: 6, col: '#6a8a4a', h: 15 },
  magma: { hp: 40, spd: 26, dmg: 8, xp: 4, r: 7, col: '#ff6a20', h: 14 },
  knight: { hp: 70, spd: 30, dmg: 10, xp: 6, r: 7, col: '#5a5a6a', h: 16, kbRes: .5 },
  // Glacenoire
  snowling: { hp: 11, spd: 31, dmg: 4, xp: 1, r: 6, col: '#e8f4ff', h: 12 },
  icewolf: { hp: 15, spd: 50, dmg: 5, xp: 2, r: 6, col: '#a8d8ff', h: 10 },
  frostbat: { hp: 9, spd: 60, dmg: 3, xp: 1, r: 5, col: '#8ac8ff', h: 7, fly: true },
  frostskel: { hp: 36, spd: 33, dmg: 8, xp: 3, r: 6, col: '#d8eeff', h: 13 },
  icesprite: { hp: 12, spd: 52, dmg: 4, xp: 2, r: 5, col: '#9af0ff', h: 9, fly: true },
  yeti: { hp: 210, spd: 24, dmg: 16, xp: 12, r: 9, col: '#e8f0ff', h: 17, kbRes: .25 },
  iceknight: { hp: 80, spd: 30, dmg: 11, xp: 6, r: 7, col: '#7aa8d8', h: 16, kbRes: .5 },
  // Morne-Eau (Monde 4)
  frog: { hp: 13, spd: 36, dmg: 4, xp: 1, r: 6, col: '#5a9a3a', h: 10 },
  leech: { hp: 22, spd: 24, dmg: 5, xp: 2, r: 6, col: '#6a3a5a', h: 6 },
  eel: { hp: 12, spd: 62, dmg: 4, xp: 2, r: 5, col: '#3ab89a', h: 7, fly: true },
  drowned: { hp: 42, spd: 26, dmg: 8, xp: 3, r: 6, col: '#5a8a8a', h: 15 },
  merfolk: { hp: 40, spd: 34, dmg: 9, xp: 4, r: 6, col: '#3a8aa0', h: 13 },
  siren: { hp: 34, spd: 36, dmg: 8, xp: 4, r: 6, col: '#8ae0d0', h: 13, fly: true },
  crab: { hp: 230, spd: 22, dmg: 17, xp: 13, r: 9, col: '#d0543a', h: 14, kbRes: .25 },
  rat: { hp: 11, spd: 58, dmg: 4, xp: 1, r: 5, col: '#8a7a70', h: 7 },
  trashbag: { hp: 30, spd: 24, dmg: 6, xp: 2, r: 7, col: '#3a3a44', h: 12 },
  gull: { hp: 14, spd: 60, dmg: 5, xp: 2, r: 5, col: '#e8ecf0', h: 8, fly: true },
  raccoon: { hp: 40, spd: 40, dmg: 8, xp: 3, r: 6, col: '#7a7a84', h: 12 },
  sludge: { hp: 46, spd: 26, dmg: 9, xp: 4, r: 7, col: '#8ad040', h: 11 },
  canbot: { hp: 44, spd: 30, dmg: 9, xp: 4, r: 6, col: '#c84a3a', h: 14 },
  junkgolem: { hp: 250, spd: 20, dmg: 18, xp: 14, r: 10, col: '#8a7a5a', h: 18, kbRes: .25 },
  fry: { hp: 12, spd: 56, dmg: 4, xp: 1, r: 5, col: '#f0c040', h: 9 },
  nugget: { hp: 28, spd: 28, dmg: 6, xp: 2, r: 6, col: '#d89a40', h: 9 },
  donut: { hp: 16, spd: 64, dmg: 5, xp: 2, r: 6, col: '#ff8ac0', h: 8 },
  soda: { hp: 36, spd: 34, dmg: 8, xp: 4, r: 6, col: '#d8281e', h: 14 },
  hotdog: { hp: 44, spd: 30, dmg: 9, xp: 3, r: 6, col: '#e08a50', h: 13 },
  pizza: { hp: 42, spd: 34, dmg: 9, xp: 4, r: 6, col: '#f0c060', h: 12 },
  megaburger: { hp: 270, spd: 20, dmg: 18, xp: 14, r: 10, col: '#c87a30', h: 16, kbRes: .25 },
};
const BOSSES = [
  { id: 'b_orc', name: 'Gorvak, le Roi Orc', sub: 'Il fonce droit sur vous !', hp: 900, spd: 30, dmg: 18, r: 20, sc: 3, h: 15, col: '#6fa04a' },
  { id: 'b_lich', name: 'Morvane, la Liche', sub: 'Gare à ses orbes et à ses morts-vivants !', hp: 750, spd: 28, dmg: 14, r: 14, sc: 3, h: 18, col: '#a070ff' },
  { id: 'b_slime', name: 'Gloubor, le Slime Roi', sub: 'Il bondit et se divise !', hp: 1000, spd: 0, dmg: 16, r: 22, sc: 3.5, h: 10, col: '#5a9aff' },
  { id: 'b_demon', name: 'Vexar, le Démon ailé', sub: 'Esquive ses boules de feu !', hp: 800, spd: 48, dmg: 14, r: 16, sc: 3, h: 14, col: '#ff5a3a' },
  { id: 'b_golem', name: 'Kronn, le Colosse', sub: 'Fuis quand il frappe le sol !', hp: 1300, spd: 18, dmg: 22, r: 22, sc: 3, h: 16, col: '#9aa2ae' },
  // boss finaux (un par monde, hors rotation)
  { id: 'f_dragon', name: 'Draconis, le Dragon de Valombre', sub: 'Le gardien final du monde !', hp: 2400, spd: 34, dmg: 22, r: 26, sc: 3, h: 20, col: '#d23a2a', final: true },
  { id: 'f_lord', name: 'Morgrath, le Seigneur des Cendres', sub: 'Le maître des Terres de Cendrenoire !', hp: 2600, spd: 30, dmg: 24, r: 20, sc: 3, h: 22, col: '#ff6a20', final: true },
  { id: 'f_queen', name: 'Isveria, la Reine des Glaces', sub: 'La souveraine de Glacenoire !', hp: 2800, spd: 32, dmg: 24, r: 18, sc: 3, h: 22, col: '#9ae0ff', final: true },
  { id: 'f_levi', name: 'Abyssor, le Léviathan', sub: 'La terreur des profondeurs de Morne-Eau !', hp: 3000, spd: 30, dmg: 26, r: 22, sc: 3, h: 18, col: '#2a9a9a', final: true },
  { id: 'f_burger', name: "Big Mégaburger, l'Ogre du Comptoir", sub: 'Le burger géant qui veut tout dévorer !', hp: 3400, spd: 28, dmg: 28, r: 24, sc: 3, h: 20, col: '#c87a30', final: true },
  { id: 'f_trash', name: 'Gargantas, le Roi des Ordures', sub: 'Le tas puant qui règne sur la Décharge !', hp: 3200, spd: 28, dmg: 27, r: 24, sc: 3, h: 20, col: '#7a8a3a', final: true },
];
const NB_ROT = 5; // les 5 premiers boss tournent aux vagues 5, 10, 15, 20, 25
for (const B of BOSSES) ETYPES[B.id] = { hp: B.hp, spd: B.spd, dmg: B.dmg, xp: 0, r: B.r, col: B.col, h: B.h, kbRes: .04 };
// mode d'attaque : corps à corps (par défaut), mi-distance ou longue distance (projectiles)
const ATK = { skel: ['mid', 'bone'], spider: ['mid', 'spit'], wraith: ['long', 'orb'], imp: ['long', 'fire'], magma: ['mid', 'fire'], warorc: ['mid', 'rock'],
  frostskel: ['mid', 'snow'], icesprite: ['long', 'shard'], iceknight: ['mid', 'shard'],
  merfolk: ['mid', 'water'], siren: ['long', 'water'], sludge: ['mid', 'spit'], canbot: ['mid', 'rock'], gull: ['long', 'spit'], soda: ['long', 'water'], pizza: ['mid', 'fire'] };
for (const k in ATK) { ETYPES[k].atk = ATK[k][0]; ETYPES[k].pj = ATK[k][1]; }
const ETYPE_IDS = Object.keys(ETYPES);
// t = temps passé dans la zone (s)
const MAPS = [
  { id: 'plaine', name: 'Plaine de Valombre', d: 'Herbe, ruines et tombes', minion: 'skel',
    mix: t => [['slime', t < 150 ? 10 : 3], ['goblin', t > 20 ? 8 : 0], ['bat', t > 55 ? 6 : 0], ['skel', t > 110 ? 7 : 0], ['orc', t > 200 ? (t > 420 ? 6 : 3) : 0]] },
  { id: 'foret', name: 'Forêt de Brumesombre', d: 'Arbres noirs, champignons et lucioles', minion: 'spider',
    mix: t => [['wolf', 8], ['spider', t > 10 ? 8 : 2], ['goblin', 5], ['bat', 4], ['orc', t > 180 ? 5 : 1]] },
  { id: 'crypte', name: 'Cimetière maudit', d: 'Tombes, brume et morts-vivants', minion: 'zombie',
    mix: t => [['zombie', 9], ['skel', 8], ['bat', 4], ['wraith', t > 30 ? 5 : 1], ['orc', t > 120 ? 4 : 1]] },
  { id: 'cendre', name: 'Terres de Cendrenoire', d: 'Roche volcanique, lave et cendres', minion: 'wraith',
    mix: t => [['ashgob', t < 150 ? 10 : 3], ['imp', t > 20 ? 7 : 0], ['hound', t > 55 ? 6 : 0], ['wraith', t > 110 ? 7 : 0], ['warorc', t > 200 ? (t > 420 ? 6 : 3) : 0], ['troll', t > 320 ? (t > 520 ? 4 : 2) : 0]] },
  { id: 'forge', name: 'Mines de Forge-Noire', d: 'Galeries, rails et coulées de lave', minion: 'magma',
    mix: t => [['ashgob', 6], ['hound', 7], ['magma', t > 10 ? 7 : 2], ['imp', 5], ['warorc', t > 120 ? 5 : 2], ['troll', t > 240 ? 2 : 0]] },
  { id: 'citadelle', name: 'Citadelle des Cendres', d: 'Dalles noires, braseros et chaînes', minion: 'knight',
    mix: t => [['knight', 8], ['warorc', 6], ['wraith', 5], ['hound', 4], ['troll', t > 60 ? 3 : 1], ['imp', 3]] },
  { id: 'toundra', name: 'Toundra de Glacenoire', d: 'Neige, sapins gelés et lacs glacés', minion: 'icewolf',
    mix: t => [['snowling', t < 150 ? 10 : 3], ['icewolf', t > 20 ? 4 : 0], ['frostbat', t > 55 ? 6 : 0], ['frostskel', t > 110 ? 7 : 0], ['icesprite', t > 200 ? 3 : 0], ['yeti', t > 320 ? (t > 520 ? 4 : 2) : 0]] },
  { id: 'caverne', name: 'Cavernes de Givre', d: 'Cristaux, stalactites et eaux gelées', minion: 'frostbat',
    mix: t => [['frostbat', 7], ['icesprite', t > 10 ? 7 : 2], ['frostskel', 6], ['icewolf', 4], ['yeti', t > 120 ? 3 : 1]] },
  { id: 'palais', name: 'Palais gelé', d: 'Dalles de glace, colonnes et trônes', minion: 'iceknight',
    mix: t => [['iceknight', 8], ['frostskel', 6], ['icesprite', 5], ['icewolf', 4], ['yeti', t > 60 ? 3 : 1]] },
  { id: 'marais', name: 'Marais de Morne-Eau', d: 'Eaux noires, roseaux et saules', minion: 'frog',
    mix: t => [['frog', t < 150 ? 10 : 3], ['leech', t > 20 ? 7 : 0], ['eel', t > 55 ? 6 : 0], ['drowned', t > 110 ? 7 : 0], ['merfolk', t > 200 ? 3 : 0], ['crab', t > 320 ? (t > 520 ? 4 : 2) : 0]] },
  { id: 'engloutie', name: 'Cité engloutie', d: 'Dalles inondées, colonnes brisées et algues', minion: 'drowned',
    mix: t => [['drowned', 8], ['merfolk', t > 10 ? 7 : 2], ['eel', 5], ['leech', 4], ['siren', t > 60 ? 4 : 1], ['crab', t > 120 ? 3 : 1]] },
  { id: 'abysse', name: "Sanctuaire de l'Abysse", d: 'Roche noire et coraux qui brillent', minion: 'siren',
    mix: t => [['siren', 6], ['merfolk', 7], ['drowned', 5], ['eel', 5], ['crab', t > 60 ? 3 : 1]] },
  { id: 'decharge', name: 'La Décharge', d: "Montagnes d'ordures, poubelles et pneus", minion: 'rat',
    mix: t => [['rat', t < 150 ? 10 : 3], ['trashbag', t > 20 ? 7 : 0], ['gull', t > 55 ? 6 : 0], ['raccoon', t > 110 ? 7 : 0], ['canbot', t > 200 ? 3 : 0], ['junkgolem', t > 320 ? (t > 520 ? 4 : 2) : 0]] },
  { id: 'egouts', name: 'Les Égouts', d: 'Tunnels, eaux vertes et grilles rouillées', minion: 'sludge',
    mix: t => [['sludge', 8], ['rat', 7], ['trashbag', 5], ['raccoon', t > 10 ? 5 : 2], ['gull', 3], ['junkgolem', t > 120 ? 3 : 1]] },
  { id: 'casse', name: 'La Casse', d: 'Carcasses de voitures, ferraille et barils', minion: 'canbot',
    mix: t => [['canbot', 8], ['raccoon', 6], ['sludge', 5], ['gull', 4], ['junkgolem', t > 60 ? 3 : 1], ['trashbag', 3]] },
  { id: 'salle', name: 'Le Fast-Food', d: 'Carrelage, tables et plateaux', minion: 'fry',
    mix: t => [['fry', t < 150 ? 10 : 3], ['nugget', t > 20 ? 7 : 0], ['donut', t > 55 ? 6 : 0], ['hotdog', t > 110 ? 7 : 0], ['soda', t > 200 ? 3 : 0], ['megaburger', t > 320 ? (t > 520 ? 4 : 2) : 0]] },
  { id: 'cuisine', name: 'Les Cuisines', d: 'Grills, friteuses et flammes', minion: 'hotdog',
    mix: t => [['hotdog', 8], ['pizza', t > 10 ? 7 : 2], ['fry', 6], ['nugget', 5], ['donut', 3], ['megaburger', t > 120 ? 3 : 1]] },
  { id: 'drive', name: 'Le Drive', d: 'Parking, enseignes et gobelets', minion: 'soda',
    mix: t => [['soda', 7], ['pizza', 6], ['donut', 6], ['hotdog', 5], ['megaburger', t > 60 ? 3 : 1], ['nugget', 3]] },
];
const WORLDS = [
  { id: 'w1', name: 'Monde 1 — Valombre', short: 'Valombre', zones: [0, 1, 2], final: 'f_dragon' },
  { id: 'w2', name: 'Monde 2 — Cendrenoire', short: 'Cendrenoire', zones: [3, 4, 5], final: 'f_lord' },
  { id: 'w3', name: 'Monde 3 — Glacenoire', short: 'Glacenoire', zones: [6, 7, 8], final: 'f_queen' },
  { id: 'w4', name: 'Monde 4 — Morne-Eau', short: 'Morne-Eau', zones: [9, 10, 11], final: 'f_levi' },
  { id: 'w5', name: 'Monde 5 — La Décharge', short: 'La Décharge', zones: [12, 13, 14], final: 'f_trash' },
  { id: 'w6', name: 'Monde 6 — Fast-Food', short: 'Fast-Food', zones: [15, 16, 17], final: 'f_burger' },
];
const DIFFS = [{ id: 0, name: 'Normal', hp: 1, dmg: 1, gold: 1, spawn: 1, d: 'Le jeu de base' }, { id: 1, name: 'Difficile', hp: 1.4, dmg: 1.2, gold: 1.5, spawn: 1.15, d: 'Monstres plus solides · or ×1,5' }, { id: 2, name: 'Cauchemar', hp: 2, dmg: 1.5, gold: 2.2, spawn: 1.3, d: 'Pour les plus fous · or ×2,2' }];
const WAVES_PER_ZONE = 10, LAST_WAVE = 25;
// vague dans le cycle (1..25) ; changement de zone après les boss des vagues 10 et 20, boss final à la 25
const wcyc = w => ((w - 1) % LAST_WAVE) + 1, isGate = w => wcyc(w) === 10 || wcyc(w) === 20;
const SKINS = [{ id: 'base', name: 'Originale', price: 0 }, { id: 'red', name: 'Écarlate', price: 4500 }, { id: 'frost', name: 'Givre', price: 6000 }, { id: 'shadow', name: 'Ombre', price: 7500 }, { id: 'gold', name: 'Or royal', price: 0, ach: 'win_all' }, { id: 'emerald', name: 'Émeraude', price: 9000 }, { id: 'santa', name: 'Père Noël', price: 0, ach: 'xmas' }];
const MODS = [{ id: 'glass', name: 'Canon de verre', d: 'PV divisés par 2, dégâts doublés' }, { id: 'swarm', name: 'Nuée', d: '50 % de monstres en plus, or ×1,5' },
  { id: 'elites', name: 'Élite', d: "Trois fois plus d'élites" }, { id: 'fast', name: 'Frénésie', d: 'Monstres 25 % plus rapides' },
  { id: 'famine', name: 'Disette', d: 'Aucun cœur ni poulet ne tombe' }, { id: 'arsenal', name: 'Arsenal', d: 'Tu commences avec 2 armes de plus' }];
// Défi du jour : le même pour tout le monde, tiré de la date (AAAA-MM-JJ, heure de Paris)
function dailyOf(date) { let h = 2166136261; for (const ch of 'valombre' + date) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  const pick = (n, k) => { h = Math.imul(h ^ (h >>> 15), 2246822519 + k) >>> 0; return h % n; };
  const wd = new Date(date + 'T12:00:00Z').getUTCDay();
  return { date, world: WORLDS[pick(WORLDS.length, 1)].id, hero: HERO_IDS[pick(HERO_IDS.length, 2)], diff: wd === 0 ? 2 : wd === 6 ? 1 : pick(2, 3), mod: MODS[pick(MODS.length, 4)].id }; }
const worldOf = id => { const i = WORLDS.findIndex(w => w.id === id); if (i >= 0) return i; if (id === 'cendre') return 1; return 0; };
const EPROJ_IDS = ['orb', 'fire', 'rock', 'shard', 'bone', 'spit', 'snow', 'water'];
const PROJ_IDS = ['dagger', 'arrow', 'bolt', 'fire', 'axe', 'ice', 'bomb', 'boomer'];
for (const id in WEAPONS) { const W = WEAPONS[id]; if (W.base && PIMG[W.base]) { W.vp = id; W.vspr = W.spr || PIMG[W.base]; PROJ_IDS.push(id); } }
const PICK_IDS = ['chest', 'food', 'magnet', 'heart', 'scroll', 'gold', 'gift', 'qitem'];
// Événement de Noël : du 1er décembre au 6 janvier (date AAAA-MM-JJ)
const isXmas = d => { const m = +d.slice(5, 7), j = +d.slice(8, 10); return m === 12 || (m === 1 && j <= 6); };
const MININAME = { skel: 'Ossyrion, le Squelette chef', spider: 'Tisseuse, la Mère des araignées', zombie: 'Gargouillard, le Zombie géant', wraith: 'Hurlevent, le Spectre ancien', magma: 'Brasier, le Cœur de magma', knight: 'Sire Noirval, le Chevalier noir', icewolf: 'Crocs-Blancs, le Loup alpha', frostbat: 'Givrelle, la Reine des chauves-souris', iceknight: 'Sire Glacior, le Chevalier de glace', frog: 'Gros-Ventre, le Crapaud roi', drowned: 'Le Capitaine noyé', siren: 'Ondine, la Sirène noire', merfolk: 'Trident, le Chef des hommes-poissons', crab: 'Carapace, le Crabe titan', rat: 'Croc-Pourri, le Rat géant', sludge: 'Glouglou, la Boue vivante', canbot: 'Rouillard, le Robot-canette', trashbag: 'Gros-Sac, le Sac crevé', raccoon: 'Masque, le Raton chef', fry: 'Grande Frite, la Frite géante', nugget: 'Croustillant, le Nugget royal', soda: 'Pétillant, le Gobelet géant', hotdog: 'Saucisson, le Hot-dog chef', pizza: 'Margarita, la Part géante', donut: 'Glaçure, le Donut fou' };
const TRAP_IDS = ['spikes', 'web', 'grave', 'lava', 'fire', 'ice', 'icicle', 'frostvent', 'bog'];
const TRAP_OF = { plaine: 'spikes', foret: 'web', crypte: 'grave', cendre: 'lava', forge: 'lava', citadelle: 'fire', toundra: 'ice', caverne: 'icicle', palais: 'frostvent', marais: 'bog', engloutie: 'bog', decharge: 'spikes', egouts: 'bog', casse: 'fire', salle: 'bog', cuisine: 'fire', drive: 'spikes' };
const TRAP_INFO = { spikes: 'Pièges à pointes', web: 'Toiles qui ralentissent', grave: 'Tombes qui relâchent des morts', lava: 'Lave brûlante', fire: 'Braseros qui explosent', ice: 'Glace qui fait glisser', icicle: 'Stalactites qui tombent', frostvent: 'Souffles glacés', bog: 'Vase qui ralentit' };
const EVENT_IDS = ['altar', 'merchant', 'cursed'];
// effet des pièges sur le déplacement (partagé avec la prédiction du client) ; traps = [{k,x,y,r,on}]
function trapState(traps, x, y) { let sm = 1, ice = false; for (const tr of traps) {
  if (tr.k === 'web' && Math.hypot(x - tr.x, y - tr.y) < tr.r) sm = Math.min(sm, .5);
  else if (tr.k === 'bog' && Math.hypot(x - tr.x, (y - tr.y) * 1.3) < tr.r) sm = Math.min(sm, .55);
  else if (tr.k === 'frostvent' && tr.on && Math.hypot(x - tr.x, (y - tr.y) * 1.2) < tr.r) sm = Math.min(sm, .45);
  else if (tr.k === 'ice' && Math.hypot(x - tr.x, (y - tr.y) * 1.3) < tr.r) ice = true; } return { sm, ice }; }
const BLESS = [{ id: 'fury', name: 'Fureur', d: '+40 % de dégâts' }, { id: 'haste', name: 'Célérité', d: '+25 % de vitesse' }, { id: 'focus', name: 'Concentration', d: '-25 % de recharge des armes' }, { id: 'life', name: 'Vitalité', d: 'PV au max + forte régénération' }];
const GATES = [{ x: CX, y: IN.y0 + 4, s: 't' }, { x: CX, y: IN.y1 - 6, s: 'b' }, { x: IN.x0 + 6, y: CY, s: 'l' }, { x: IN.x1 - 6, y: CY, s: 'r' }];
const SPAWN = [[CX, CY + 6], [CX - 26, CY + 6], [CX + 26, CY + 6], [CX, CY + 34]];
const xpFor = l => Math.floor(3 + l * 3 + Math.pow(l, 1.5) * .5);
const xpMul = lvl => 1 / (1 + .08 * (lvl - 1));

function createGame(solo, worldId, opts) { opts = opts || {}; const ST = opts.story || null; Object.assign(IN, ST ? { x0: 16, y0: 16, x1: ST.w - 16, y1: ST.h - 16 } : IN0); const MOD = MODS.some(m => m.id === opts.mod) ? opts.mod : null; const DF = DIFFS[Math.max(0, Math.min(2, opts.diff | 0))];
  const WI = worldOf(worldId), WORLD = WORLDS[WI]; let MI = ST && ST.mi != null ? ST.mi : WORLD.zones[0], MAP = MAPS[MI];
  const G = { solo, story: !!ST, vt: ST ? ST.vt || 0 : 0, dens: ST ? ST.dens || 20 : 0, cp: ST ? { x: ST.x, y: ST.y } : null, sT: 0, deaths: 0, tagKills: {}, qItems: {}, nDie: 0, allies: [], fires: [], xmas: !!opts.xmas, gifts: 0, mini: null, miniCount: 0, vs: !!opts.vs, sendOut: 0, sentTotal: 0, recv: 0, mod: MOD, bossKills: 0, eliteKills: 0, evUsed: 0, diff: DF.id, inf: !!opts.inf, gold: 0, traps: [], event: null, bless: null, lastEv: null, world: WORLD.id, wi: WI, zone: 0, zoneStart: 0, transT: 0, gateBoss: null, finalBoss: null, win: false, warns: [], map: MAP.id, mi: MI, lvl: 1, xp: 0, xpNext: xpFor(1), t: 0, kills: 0, wave: 0, nextWave: .4, boss: null, bossCount: 0, spawnT: 1, enemies: [], projs: [], eprojs: [], pickups: [], portals: [], players: [], ev: [], nNum: 0, gfl: [0, 0, 0, 0], over: false, eid: 1 };
  let sfxSeen = new Set(), curW = null;
  let WX = null;
  const EV = o => { if (o.k === 'num') { if (G.nNum >= 60) return; G.nNum++; } if (WX && o.k === 'fx') { if (WX.fx && o.f === 'bolt') o.f = WX.fx; if (WX.col && o.f !== 'rain') o.c = WX.col; } if (G.ev.length < 500) G.ev.push(o); };
  const SFX = (s, p) => { const k = s + (p == null ? '' : ':' + p); if (sfxSeen.has(k)) return; sfxSeen.add(k); EV({ k: 'sfx', s, p }); };
  const find = id => G.players.find(p => p.id === id);
  const nP = () => Math.max(1, G.players.length);

  /* ---------- grille spatiale ---------- */
  const grid = new Map(), CS = 32, gk = (x, y) => (x + 50000) * 100000 + (y + 50000);
  function gridBuild() { grid.clear(); for (const e of G.enemies) { if (e.dead) continue; const k = gk(Math.floor(e.x / CS), Math.floor(e.y / CS)); let a = grid.get(k); if (!a) { a = []; grid.set(k, a); } a.push(e); } }
  function query(x, y, r, cb) { const x0 = Math.floor((x - r) / CS), x1 = Math.floor((x + r) / CS), y0 = Math.floor((y - r) / CS), y1 = Math.floor((y + r) / CS);
    for (let cx = x0; cx <= x1; cx++) for (let cy = y0; cy <= y1; cy++) { const a = grid.get(gk(cx, cy)); if (a) for (let i = 0; i < a.length; i++) if (!a[i].dead) cb(a[i]); } }
  const d2 = (e, x, y) => (e.x - x) * (e.x - x) + (e.y - y) * (e.y - y);
  function nearestPlayer(x, y) { let b = null, bd = 1e18; for (const p of G.players) { if (p.down || p.afk) continue; const d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < bd) { bd = d; b = p; } } return b; }

  /* ---------- joueurs ---------- */
  function computeStats(p) { const P = p.passives, n = k => P[k] || 0, H = p.H;
    p.maxHp = H.hp + 20 * n('coeur'); p.dmgMul = H.dmg * (1 + .1 * n('force')); p.speed = H.speed * (1 + .08 * n('bottes')); p.cdMul = Math.pow(.93, n('sablier'));
    p.magnet = 40 * (1 + .35 * n('aimant')); p.critBase = .05 + .04 * n('trefle'); p.armor = H.armor + n('armure'); p.regen = .4 * n('regen'); p.area = 1 + .1 * n('zone'); p.range = H.range * (1 + .06 * n('zone'));
    const M = p.meta || {}, ML = M.mast || 1; if (ML >= 2) p.dmgMul *= 1.03; if (ML >= 3) p.maxHp += 10; if (ML >= 4) p.speed *= 1.03; if (ML >= 5) p.range *= 1.05; if (ML >= 6) p.dmgMul *= 1.03; if (ML >= 7) p.maxHp += 10; if (ML >= 9) p.dmgMul *= 1.04;
    p.maxHp += 10 * (M.hp || 0); p.dmgMul *= 1 + .05 * (M.dmg || 0); p.speed *= 1 + .03 * (M.spd || 0); p.regen += .15 * (M.regen || 0);
    p.magnet *= 1 + .15 * (M.magnet || 0); p.critBase += .02 * (M.crit || 0); p.armor += M.armor || 0;
    const PT = M.pet && PETS.find(x => x.id === M.pet.id); p.petXp = 0; p.petGold = 0;
    if (PT) PT.b.forEach(([k, v], i) => { const x = v * ((M.pet.lv || [])[i] || 0); if (!x) return;
      if (k === 'dmg') p.dmgMul *= 1 + x / 100; else if (k === 'spd') p.speed *= 1 + x / 100; else if (k === 'hp') p.maxHp += x; else if (k === 'crit') p.critBase += x / 100;
      else if (k === 'xp') p.petXp += x; else if (k === 'magnet') p.magnet *= 1 + x / 100; else if (k === 'range') p.range *= 1 + x / 100; else if (k === 'cd') p.cdMul *= 1 - x / 100;
      else if (k === 'gold') p.petGold += x; else if (k === 'regen') p.regen += x; else if (k === 'armor') p.armor += x; else if (k === 'area') p.area *= 1 + x / 100; });
    if (p.hero === 'esclave') { p.petGold += 20; p.magnet *= 1.35; }
    if (p.hero === 'burger') p.regen += .5;
    const RL = p.relics || []; if (RL.includes('dragon')) p.maxHp += 30; if (RL.includes('skull')) { p.maxHp = Math.round(p.maxHp * .85); p.dmgMul *= 1.25; }
    if (RL.includes('rune')) p.magnet *= 2; if (RL.includes('eye')) p.range *= 1.15; p.dashMax = RL.includes('hourglass') ? 1.32 : 2.2;
    if (MOD === 'glass') { p.maxHp = Math.round(p.maxHp * .5); p.dmgMul *= 2; }
    const B = G.bless ? G.bless.k : null; if (B === 'fury') p.dmgMul *= 1.4; else if (B === 'haste') p.speed *= 1.25; else if (B === 'focus') p.cdMul *= .75; else if (B === 'life') p.regen += 3; }
  const critChance = p => p.critBase + (p.hero === 'orin' ? Math.min(.6, .03 * p.lvl) : 0);
  function addPlayer(id, name, heroId, meta, skin) { const H = HEROES.find(h => h.id === heroId) || HEROES[0], sp = SPAWN[G.players.length % 4];
    const p = { id, name: String(name || 'Joueur').slice(0, 14), H, hero: H.id, x: sp[0], y: sp[1], hp: 1, lvl: G.lvl, pending: 0, choices: null, chooseT: 0, weapons: {}, passives: {},
      dir: { x: 1, y: 0 }, face: 1, inv: 0, critBuff: 0, hits: 0, tempW: [], moving: false, evoDone: false, mx: 0, my: 0, dashCd: 0, dashT: 0, skCd: 0, rage: 0, ddx: 0, ddy: 0, ivx: 0, ivy: 0, sm: 1, ice: false, afk: false, down: false, rev: 0, kills: 0, relics: [], dmgBy: {}, dmg: 0, taken: 0, healed: 0, revs: 0, skin: Math.max(0, Math.min(SKINS.length - 1, skin | 0)), meta: cleanMeta(meta) };
    p.rrN = 0; p.revives = p.meta.revive;
    computeStats(p); p.hp = p.maxHp; p.weapons[H.weapon] = { lvl: 1, t: 0 };
    if (MOD === 'arsenal') { const o = Object.keys(WEAPONS).filter(k => k !== H.weapon && WEAPONS[k].hero === H.id).sort(() => Math.random() - .5).slice(0, 2); for (const k of o) p.weapons[k] = { lvl: 1, t: 0 }; }
    G.players.push(p); return p; }
  function removePlayer(id) { G.players = G.players.filter(p => p.id !== id); }
  function dash(id) { const p = find(id); if (!p || p.down || p.afk || p.dashCd > 0 || (p.choices && !G.solo)) return;
    let dx = p.mx, dy = p.my, l = Math.hypot(dx, dy); if (l < .1) { dx = p.dir.x; dy = p.dir.y; l = Math.hypot(dx, dy) || 1; }
    p.ddx = dx / l; p.ddy = dy / l; p.dashT = .2; p.dashCd = p.dashMax || 2.2; p.nDash = (p.nDash | 0) + 1; p.inv = Math.max(p.inv, .3);
    EV({ k: 'puff', x: R(p.x), y: R(p.y + 4), c: '#d8d0e8', n: 6 }); SFX('dodge', p.id); }
  function setAfk(id, v) { const p = find(id); if (p) { p.afk = !!v; if (v) { p.mx = 0; p.my = 0; } } }
  function emote(id, i) { const p = find(id); if (p && i >= 0 && i < 10) EV({ k: 'emote', p: id, i: i | 0 }); }
  function setInput(id, mx, my) { const p = find(id); if (!p) return; mx = +mx || 0; my = +my || 0; const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; } p.mx = mx; p.my = my; }
  function heal(p, n, quiet) { const b = p.hp; p.hp = Math.min(p.maxHp, p.hp + n); if (!quiet && p.hp > b) { EV({ k: 'num', x: R(p.x), y: R(p.y - 14), v: R(p.hp - b), c: 3 }); SFX('heal', p.id); } }
  // XP commune à toute l'équipe : un seul niveau, chaque montée de niveau donne un choix à chaque joueur
  function teamXP(v) { const xb = G.players.length ? 1 + G.players.reduce((a, q) => a + .05 * ((q.meta.xp || 0) + ((q.meta.mast || 1) >= 8 ? 1 : 0)) + (q.petXp || 0) / 100, 0) / G.players.length : 1; G.xp += v * xb * xpMul(G.lvl); while (G.xp >= G.xpNext) { G.xp -= G.xpNext; G.lvl++; G.xpNext = xpFor(G.lvl); for (const q of G.players) { q.lvl = G.lvl; q.pending++; if (q.hero === 'burger' && !q.down) q.hp = Math.min(q.maxHp, q.hp + 10); } } }
  function skill(id) { const p = find(id); if (!p || p.down || p.afk || p.skCd > 0 || (p.choices && !G.solo)) return; const S = SKILLS[p.hero]; if (!S) return;
    p.skCd = S.cd; p.nSkill = (p.nSkill | 0) + 1; curW = 'skill'; WX = null; const lv = 1 + p.lvl / 25; EV({ k: 'text', x: R(p.x), y: R(p.y - 22), s: S.name.toUpperCase(), c: '#ffe08a' });
    if (p.hero === 'brakk') { let dx = p.dir.x, dy = p.dir.y; const l = Math.hypot(dx, dy) || 1; p.ddx = dx / l; p.ddy = dy / l; p.dashT = .38; p.inv = Math.max(p.inv, .8);
      for (let k = 0; k <= 4; k++) { const x = p.x + p.ddx * 24 * k, y = p.y + p.ddy * 24 * k; aoe(x, y, 26, 45 * lv, 240, p); } EV({ k: 'fx', f: 'ring', x: R(p.x + p.ddx * 50), y: R(p.y + p.ddy * 50), R: 60, l: .3, c: '#a8c8f0' }); EV({ k: 'shake', v: 5 }); SFX('boom'); }
    else if (p.hero === 'kaia') { p.critBuff = Math.max(p.critBuff, 5); p.inv = Math.max(p.inv, 2); EV({ k: 'puff', x: R(p.x), y: R(p.y), c: '#a070ff', n: 16 }); SFX('dash', p.id); }
    else if (p.hero === 'orin') { for (let i = 0; i < 24; i++) { const a = i * TAU / 24; shoot(p, { vx: Math.cos(a) * 300, vy: Math.sin(a) * 300, dmg: 30 * lv, pierce: 5, life: .9, img: 'arrow', kb: 40 }); } for (let i = G.projs.length - 24; i < G.projs.length; i++) G.projs[i].w = 'skill'; SFX('zap'); }
    else if (p.hero === 'nyx') { for (let i = 0; i < 6; i++) p.tempW.push({ life: 12 }); heal(p, p.maxHp * .25); EV({ k: 'fx', f: 'ring', x: R(p.x), y: R(p.y), R: 70, l: .4, c: '#c090ff' }); SFX('heal', p.id); }
    else if (p.hero === 'aldric') { for (const q of G.players) if (!q.down && !q.afk) { const hb = q.hp; heal(q, q.maxHp * .4); if (q !== p) p.healed += q.hp - hb; } EV({ k: 'fx', f: 'ring', x: R(p.x), y: R(p.y), R: 100, l: .5, c: '#ffe08a' }); aoe(p.x, p.y, 100, 40 * lv, 160, p); SFX('heal', p.id); }
    else if (p.hero === 'ysolde') { query(p.x, p.y, 176, e => { if (d2(e, p.x, p.y) < 150 * 150) { e.frz = e.boss || e.mini ? 1 : 3; e.slow = Math.max(e.slow || 0, 5); hit(e, 25 * lv, {}, p); } }); EV({ k: 'fx', f: 'ring', x: R(p.x), y: R(p.y), R: 150, l: .5, c: '#bff0ff' }); SFX('zap'); }
    else if (p.hero === 'malric') { for (let i = 0; i < 5; i++) { const a = i * TAU / 5; G.allies.push({ owner: p, x: clamp(p.x + Math.cos(a) * 20, IN.x0 + 8, IN.x1 - 8), y: clamp(p.y + Math.sin(a) * 16, IN.y0 + 8, IN.y1 - 8), life: 14, dmg: 14 * lv, t: 0, face: 1, evo: false });
      EV({ k: 'puff', x: R(p.x + Math.cos(a) * 20), y: R(p.y + Math.sin(a) * 16), c: '#8aff9a', n: 8 }); } SFX('heal', p.id); }
    else if (p.hero === 'burger') { heal(p, p.maxHp * .25); p.rage = Math.max(p.rage, 5); for (let i = 0; i < 16; i++) { const a = i * TAU / 16; shoot(p, { vx: Math.cos(a) * 260, vy: Math.sin(a) * 260, dmg: 24 * lv, pierce: 3, life: .8, img: 'f_fries', kb: 40 }); } for (let i = G.projs.length - 16; i < G.projs.length; i++) G.projs[i].w = 'skill';
      EV({ k: 'fx', f: 'ring', x: R(p.x), y: R(p.y), R: 60, l: .4, c: '#ffd860' }); EV({ k: 'puff', x: R(p.x), y: R(p.y), c: '#ff6a3a', n: 14 }); SFX('heal', p.id); }
    else if (p.hero === 'esclave') { p.inv = Math.max(p.inv, .6); aoe(p.x, p.y, 105, 50 * lv, 220, p); heal(p, p.maxHp * .15);
      for (let k = 0; k < 3; k++) EV({ k: 'fx', f: 'ring', x: R(p.x), y: R(p.y), R: 40 + k * 32, l: .3 + k * .08, c: k === 1 ? '#c89a5a' : '#c8c0b0' }); EV({ k: 'puff', x: R(p.x), y: R(p.y), c: '#a89a80', n: 18 }); EV({ k: 'shake', v: 4 }); SFX('boom'); }
    else if (p.hero === 'esteban') { p.inv = Math.max(p.inv, 1.2); const L = []; query(p.x, p.y, 180, e => { if (!e.dead && d2(e, p.x, p.y) < 170 * 170) L.push(e); }); L.sort((a, b) => d2(a, p.x, p.y) - d2(b, p.x, p.y));
      for (const e of L.slice(0, 10)) { hit(e, 60 * lv, { kb: 140, fx: p.x, fy: p.y }, p); EV({ k: 'fx', f: 'ring', x: R(e.x), y: R(e.y), R: 14, l: .25, c: '#ffffff' }); EV({ k: 'puff', x: R(e.x), y: R(e.y), c: '#ff5a4a', n: 5 }); }
      EV({ k: 'fx', f: 'ring', x: R(p.x), y: R(p.y), R: 80, l: .35, c: '#ff5a4a' }); EV({ k: 'shake', v: 3 }); SFX('dash', p.id); }
    else if (p.hero === 'hrolf') { p.rage = 7; EV({ k: 'fx', f: 'ring', x: R(p.x), y: R(p.y), R: 50, l: .4, c: '#ff5040' }); EV({ k: 'shake', v: 4 }); SFX('boom'); }
    curW = null; }
  function petUpdate(p, dt) { const q = p.pet, PT = PETS[q.k], lvs = (p.meta.pet.lv || []).reduce((a, b) => a + b, 0), dmg = (PT.melee ? 10 : 7) * (1 + .05 * lvs) * (1 + tS() / 600);
    q.t -= dt; let tx = p.x - 14 * p.face, ty = p.y - 6;
    if (PT.melee) { const e = nearest(p.x, p.y, 90); if (e) { tx = e.x; ty = e.y; if (q.t <= 0 && Math.hypot(e.x - q.x, e.y - q.y) < e.r + 10) { q.t = .8; curW = 'pet'; WX = null; hit(e, dmg, { kb: 40, fx: q.x, fy: q.y }, p); curW = null; EV({ k: 'fx', f: 'slash', x: R(q.x), y: R(q.y - 2), R: e.x > q.x ? 10 : -10, l: .15, c: '#ffffff' }); } } }
    else if (q.t <= 0) { const e = nearest(q.x, q.y, 130); if (e) { q.t = 1.1; const a = Math.atan2(e.y - q.y, e.x - q.x);
      G.projs.push({ owner: p, x: q.x, y: q.y - 2, vx: Math.cos(a) * 210, vy: Math.sin(a) * 210, dmg, pierce: 1, life: .75, img: PT.pj, r: 3, kb: 20, hit: new Set(), rot: 0, w: 'pet', explode: PT.pj === 'fire' ? 14 : 0, slow: PT.pj === 'ice' ? 1.5 : 0 }); } else q.t = .3; }
    const dx = tx - q.x, dy = ty - q.y, d = Math.hypot(dx, dy); if (d > 220) { q.x = p.x; q.y = p.y; } else if (d > 2) { const m = Math.min(d, (PT.melee ? 150 : 115) * dt * (d > 60 ? 2 : 1)); q.x += dx / d * m; q.y += dy / d * m; if (Math.abs(dx) > 1) q.f = dx < 0 ? -1 : 1; } }
  function hurtPlayer(p, d) { if (p.inv > 0 || p.down || p.afk || p.dashT > 0 || (p.choices && !G.solo)) return;
    if (p.hero === 'kaia' && Math.random() < .15) { p.inv = .3; p.critBuff = 1.5; EV({ k: 'text', x: R(p.x), y: R(p.y - 16), s: 'ESQUIVE', c: '#c894f0' }); SFX('dodge', p.id); return; }
    if (p.hero === 'esteban' && Math.random() < .12) { p.inv = .35; EV({ k: 'text', x: R(p.x), y: R(p.y - 16), s: 'PARADE', c: '#ff8a7a' }); const cw = curW; curW = 'parry'; WX = null; query(p.x, p.y, 70, e => { if (d2(e, p.x, p.y) < (44 + e.r) ** 2) hit(e, 26 * (1 + p.lvl / 25), { kb: 160, fx: p.x, fy: p.y }, p); }); curW = cw; EV({ k: 'fx', f: 'ring', x: R(p.x), y: R(p.y), R: 44, l: .25, c: '#ffffff' }); SFX('dodge', p.id); return; }
    if (p.hero === 'brakk') { d *= .8; if (++p.hits >= 6) { p.hits = 0; shockwave(p); } }
    d = Math.max(1, d - p.armor); p.taken += d; p.hp -= d; p.inv = .5; EV({ k: 'hurt', p: p.id }); EV({ k: 'num', x: R(p.x), y: R(p.y - 14), v: R(d), c: 2 }); SFX('hurt', p.id);
    if (p.hp <= 0 && p.relics.includes('phoenix') && !p.phoenix) { p.phoenix = true; p.hp = p.maxHp; p.inv = 3; EV({ k: 'text', x: R(p.x), y: R(p.y - 18), s: 'PHÉNIX !', c: '#ffb040' }); EV({ k: 'fx', f: 'ring', x: R(p.x), y: R(p.y), R: 50, l: .5, c: '#ffb040' }); SFX('level', p.id); return; }
    if (p.hp <= 0 && p.revives > 0) { p.revives--; p.hp = p.maxHp * .5; p.inv = 2.5; EV({ k: 'text', x: R(p.x), y: R(p.y - 18), s: 'SECONDE CHANCE !', c: '#7cf08a' }); SFX('heal', p.id); return; }
    if (p.hp <= 0) { p.hp = 0; p.down = true; p.rev = 0; p.choices = null; EV({ k: 'text', x: R(p.x), y: R(p.y - 18), s: 'À TERRE !', c: '#ff5a4a' }); SFX('down'); } }
  function shockwave(p) { const cw = curW; curW = 'shock'; const Rr = 64 * p.area; EV({ k: 'fx', f: 'ring', x: R(p.x), y: R(p.y), R: R(Rr), l: .35, c: '#e8c547' });
    query(p.x, p.y, Rr + 26, e => { if (d2(e, p.x, p.y) < (Rr + e.r) ** 2) hit(e, 22, { kb: 260, fx: p.x, fy: p.y }, p); }); curW = cw; SFX('boom'); EV({ k: 'shake', v: 4 }); }

  /* ---------- ennemis ---------- */
  const tS = () => G.story ? G.vt : G.t;
  function pickType() { const ws = MAP.mix(G.story ? G.vt : G.t - G.zoneStart);
    let s = 0; for (const w of ws) s += w[1]; let r = Math.random() * s; for (const w of ws) { r -= w[1]; if (r <= 0) return w[0]; } return ws[0][0]; }
  function makeEnemy(type, x, y) { const T = ETYPES[type], m = (1 + tS() / 75) * (1 + .25 * (nP() - 1));
    return { id: G.eid++, type, x, y, hp: T.hp * m * DF.hp, maxHp: T.hp * m * DF.hp, spd: T.spd * rnd(.9, 1.1) * (MOD === 'fast' ? 1.25 : 1), dmg: T.dmg * (1 + tS() / 400) * DF.dmg, xp: T.xp, r: T.r, h: T.h, col: T.col, kbRes: T.kbRes ?? 1, atk: T.atk || null, pj: T.pj, sht: rnd(1, 3), tele: 0, kbx: 0, kby: 0, flash: 0, ht: {}, face: 1, ph: rnd(TAU), sc: 1, dead: false }; }
  /* ---------- mode histoire : grande carte, apparitions autour du joueur ---------- */
  function storyTick(dt) { G.sT -= dt; const p0 = G.players.find(q => !q.down) || G.players[0]; if (!p0) return;
    for (const e of G.enemies) if (!e.dead && !e.boss && !e.mini && !e.tag && Math.hypot(e.x - p0.x, e.y - p0.y) > 720) e.dead = true;
    for (const q of G.portals) { q.t -= dt; if (q.t <= 0) { q.dead = true; const e = makeEnemy(q.type, q.x, q.y); if (q.elite) mkElite(e); G.enemies.push(e); EV({ k: 'puff', x: R(q.x), y: R(q.y), c: '#b070ff', n: 6 }); } } G.portals = G.portals.filter(q => !q.dead);
    if (G.sT > 0) return; G.sT = .3; let n = G.portals.length; for (const e of G.enemies) if (!e.dead && !e.tag && !e.boss) n++;
    for (let k = 0; k < 3 && n < G.dens; k++) { const a = rnd(TAU), d = rnd(320, 390), x = clamp(p0.x + Math.cos(a) * d, IN.x0 + 10, IN.x1 - 10), y = clamp(p0.y + Math.sin(a) * d * .8, IN.y0 + 10, IN.y1 - 10);
      if (G.players.some(p => Math.hypot(p.x - x, p.y - y) < 190)) continue; G.portals.push({ x, y, type: pickType(), t: .8, m: .8, elite: G.vt > 60 && Math.random() < .012 }); n++; } }
  function storyRespawn() { G.deaths++; const c = G.cp; G.enemies = G.enemies.filter(e => e.tag || e.boss || e.mini ? Math.hypot(e.x - c.x, e.y - c.y) > 260 || (e.boss || e.mini) : Math.hypot(e.x - c.x, e.y - c.y) > 300); G.eprojs = []; G.portals = [];
    for (const b of [G.boss, G.mini]) if (b && !b.dead) b.hp = Math.min(b.maxHp, b.hp + b.maxHp * .1);
    for (const p of G.players) { p.down = false; p.hp = p.maxHp; p.inv = 3; p.x = c.x + rnd(-10, 10); p.y = c.y + rnd(-10, 10); p.rev = 0; }
    EV({ k: 'banner', a: 'TU TE RELÈVES…', b: 'Retour au dernier feu de camp' }); SFX('heal'); }
  // apparition commandée par l'histoire : { type, x, y, elite, mini, boss (id de BOSSES), tag, hp (multiplicateur) }
  function spawnQ(o) { let e;
    if (o.boss) { const bi = BOSSES.findIndex(b => b.id === o.boss), B = BOSSES[bi]; e = makeEnemy(B.id, o.x, o.y); e.boss = true; e.bi = bi; e.final = false; e.hp = e.maxHp = o.hpAbs ? o.hpAbs * DF.hp : B.hp * (B.final ? 2.2 : 1.3) * (1 + tS() / 300) * (o.hp || 1) * DF.hp;
      e.r = B.r; e.h = B.h; e.sc = B.sc; e.spd = B.spd; e.dmg = B.dmg * (1 + tS() / 400) * DF.dmg; e.xp = 0; e.kbRes = B.final ? 0 : .04; e.ct = 3; e.tele = 0; e.charge = 0; e.t2 = 5; e.tp = 0; e.split = 0; e.tier = Math.floor(tS() / 250); e.step = 0; e.burst = 0;
      if (o.name) e.bname = o.name; G.boss = e; SFX('boss'); EV({ k: 'banner', a: 'BOSS', b: o.name || (B.name + ' — ' + B.sub) }); EV({ k: 'shake', v: 6 }); }
    else if (o.mini) { e = makeEnemy(o.type, o.x, o.y); e.mini = true; e.hp = e.maxHp = o.hpAbs ? o.hpAbs * DF.hp : e.maxHp * (26 + tS() / 25) * (o.hp || 1); e.sc = 2.2; e.r *= 1.8; e.h *= 2.2; e.dmg *= 1.6; e.kbRes = .1; e.xp = 40; e.mt = 3; e.name = o.name || MININAME[o.type] || 'Capitaine';
      G.mini = e; if (!G.boss) G.boss = e; SFX('boss'); EV({ k: 'banner', a: 'MINI-BOSS', b: e.name }); }
    else { e = makeEnemy(o.type, o.x, o.y); if (o.elite) mkElite(e); }
    e.tag = o.tag || null; G.enemies.push(e); return e.id; }
  function placeItem(x, y, tag, label) { G.pickups.push({ x, y, t: 'qitem', tag, label, nomag: true }); }
  function storyCfg(o) { if (o.vt != null) G.vt = o.vt; if (o.dens != null) G.dens = o.dens; if (o.cp) G.cp = { x: o.cp.x, y: o.cp.y }; }
  function storyState(id) { const p = find(id); return p ? { lvl: G.lvl, xp: G.xp, weapons: JSON.parse(JSON.stringify(p.weapons)), passives: Object.assign({}, p.passives), relics: p.relics.slice(), evoDone: p.evoDone } : null; }
  function storyRestore(id, st) { const p = find(id); if (!p || !st) return; G.lvl = p.lvl = st.lvl || 1; G.xp = st.xp || 0; G.xpNext = xpFor(G.lvl);
    p.weapons = {}; for (const k in st.weapons || {}) if (WEAPONS[k]) p.weapons[k] = { lvl: st.weapons[k].lvl, t: 0, evo: !!st.weapons[k].evo }; if (!Object.keys(p.weapons).length) p.weapons[p.H.weapon] = { lvl: 1, t: 0 };
    p.passives = Object.assign({}, st.passives || {}); p.relics = (st.relics || []).filter(r => RELICS.some(x => x.id === r)); p.evoDone = !!st.evoDone; computeStats(p); p.hp = p.maxHp; }
  function spawnMini() { const type = MAP.minion, T = ETYPES[type]; const e = makeEnemy(type, CX, IN.y0 + 14); G.gfl[0] = 1; G.miniCount++;
    e.mini = true; e.hp = e.maxHp = e.maxHp * (26 + G.wave * .9) * (1 + .6 * (nP() - 1)); e.sc = 2.2; e.r *= 1.8; e.h *= 2.2; e.dmg *= 1.6; e.kbRes = .1; e.xp = 40; e.mt = 3; e.name = MININAME[type] || 'Capitaine';
    G.enemies.push(e); G.mini = e; if (!G.boss) G.boss = e; SFX('boss'); EV({ k: 'banner', a: 'MINI-BOSS !', b: e.name }); EV({ k: 'shake', v: 4 }); }
  function miniAI(e, dx, dy, d, dt) { let vx = dx / d, vy = dy / d, sp = e.spd * 1.05; e.mt -= dt;
    if (e.charge > 0) { e.charge -= dt; vx = e.cdx; vy = e.cdy; sp = 165; }
    else if (e.mtele > 0) { e.mtele -= dt; sp = 0; if (e.mtele <= 0) { if (e.atk) { const k = e.atk === 'long' ? 12 : 7, base = Math.atan2(dy, dx); for (let i = 0; i < k; i++) eShoot(e.x, e.y - 4, e.atk === 'long' ? base + i * TAU / k : base + (i - (k - 1) / 2) * .16, 95, e.dmg * .6, e.pj, 4); SFX('zap'); } else { e.charge = .7; e.cdx = dx / d; e.cdy = dy / d; } } }
    else if (e.mt <= 0) { e.mt = e.atk ? 3.2 : 4; e.mtele = .6; }
    return [vx, vy, sp]; }
  function mkElite(e) { e.elite = true; e.hp = e.maxHp = e.maxHp * 7; e.dmg *= 1.4; e.sc = 1.5; e.r *= 1.35; e.h *= 1.5; e.xp = e.xp * 6 + 4; e.kbRes *= .3; e.spd *= .92; return e; }
  const eliteN = () => { let n = 0; for (const e of G.enemies) if (e.elite && !e.dead) n++; return n; };
  const maxE = () => (G.story ? 260 : 330) + 50 * (nP() - 1);
  function spawnAtGate(type) { if (G.enemies.length >= maxE()) return; let gi = (Math.random() * 4) | 0;
    const ok = [0, 1, 2, 3].filter(i => !G.players.some(p => !p.down && Math.hypot(GATES[i].x - p.x, GATES[i].y - p.y) < 90)); if (ok.length && !ok.includes(gi)) gi = ok[(Math.random() * ok.length) | 0];
    const g = GATES[gi]; let x = g.x, y = g.y; if (g.s === 't' || g.s === 'b') x += rnd(-11, 11); else y += rnd(-11, 11); const e = makeEnemy(type, x, y); if (G.wave >= 3 && Math.random() < (.002 + .00015 * G.wave) * (MOD === 'elites' ? 3 : 1) * (G.vs ? 2 : 1) && eliteN() < 1 + nP() + (MOD === 'elites' ? 2 : 0)) mkElite(e); G.enemies.push(e); G.gfl[gi] = .35; }
  function horde() { const n = Math.round((10 + G.wave * 4) * (1 + .4 * (nP() - 1)) * (MOD === 'swarm' ? 1.5 : 1)), t = pickType(); let tries = 0;
    for (let i = 0; i < n && tries < 500; tries++) { const sd = (Math.random() * 4) | 0; let x, y;
      if (sd === 0) { x = rnd(IN.x0 + 14, IN.x1 - 14); y = IN.y0 + 14; } else if (sd === 1) { x = rnd(IN.x0 + 14, IN.x1 - 14); y = IN.y1 - 14; } else if (sd === 2) { x = IN.x0 + 14; y = rnd(IN.y0 + 14, IN.y1 - 14); } else { x = IN.x1 - 14; y = rnd(IN.y0 + 14, IN.y1 - 14); }
      if (G.players.some(p => Math.hypot(x - p.x, y - p.y) < 70)) continue; G.portals.push({ x, y, type: t, t: 1 + i * .04, m: 1 + i * .04, elite: i === 0 && G.wave >= 3 }); i++; } }
  function spawnBoss() { G.bossCount++; const bi = (G.bossCount - 1 + G.wi) % NB_ROT, tier = Math.floor((G.bossCount - 1) / NB_ROT), B = BOSSES[bi];
    const e = makeEnemy(B.id, CX, IN.y0 + 12); G.gfl[0] = 1.2;
    e.boss = true; e.bi = bi; e.hp = e.maxHp = B.hp * (1 + (G.bossCount - 1) * .9) * (1 + tS() / 300) * (1 + .7 * (nP() - 1)); e.r = B.r; e.h = B.h; e.sc = B.sc;
    e.hp = e.maxHp = e.hp * DF.hp; e.spd = B.spd * (1 + tier * .15); e.dmg = B.dmg * (1 + tS() / 400) * DF.dmg; e.xp = 0; e.kbRes = .04; e.ct = 3; e.tele = 0; e.charge = 0; e.t2 = 5; e.tp = 0; e.split = 0; e.tier = tier;
    G.enemies.push(e); G.boss = e; SFX('boss'); EV({ k: 'banner', a: 'VAGUE ' + G.wave + ' · BOSS', b: B.name + ' — ' + B.sub }); EV({ k: 'shake', v: 6 }); }
  function spawnFinal() { const bi = BOSSES.findIndex(b => b.id === WORLD.final), B = BOSSES[bi];
    const e = makeEnemy(B.id, CX, IN.y0 + 18); G.gfl[0] = 2;
    e.boss = true; e.final = true; e.bi = bi; e.hp = e.maxHp = B.hp * 2.45 * (1 + tS() / 300) * (1 + .9 * (nP() - 1)) * DF.hp * (1 + .9 * Math.floor((G.wave - 1) / LAST_WAVE)); e.r = B.r; e.h = B.h; e.sc = B.sc;
    e.spd = B.spd; e.dmg = B.dmg * (1 + tS() / 400) * DF.dmg; e.xp = 0; e.kbRes = 0; e.ct = 3; e.tele = 0; e.charge = 0; e.t2 = 0; e.tier = 1; e.step = 0; e.burst = 0;
    G.enemies.push(e); G.boss = e; G.finalBoss = e; SFX('boss'); EV({ k: 'banner', a: G.inf && G.wave > LAST_WAVE ? 'BOSS FINAL · CYCLE ' + Math.ceil(G.wave / LAST_WAVE) : 'BOSS FINAL', b: B.name + ' — ' + B.sub }); EV({ k: 'shake', v: 10 }); }
  function warn(x, y, Rr, delay, dmg) { if (G.warns.length < 40) G.warns.push({ x: clamp(x, IN.x0 + 10, IN.x1 - 10), y: clamp(y, IN.y0 + 10, IN.y1 - 10), R: Rr, t: delay, m: delay, dmg }); }
  /* ---------- pièges de terrain ---------- */
  function genTraps() { G.traps = []; const ty = TRAP_OF[MAP.id]; if (!ty) return; const n = ty === 'grave' ? 4 : ty === 'fire' || ty === 'icicle' || ty === 'frostvent' ? 5 : 6; let tries = 0;
    while (G.traps.length < n && tries++ < 400) { const x = rnd(IN.x0 + 40, IN.x1 - 40), y = rnd(IN.y0 + 34, IN.y1 - 34);
      if (Math.hypot(x - CX, y - CY - 14) < 72 || G.traps.some(t => Math.hypot(t.x - x, t.y - y) < 62) || GATES.some(g => Math.hypot(g.x - x, g.y - y) < 54)) continue;
      G.traps.push({ k: ty, x: R(x), y: R(y), r: ty === 'lava' ? 15 : ty === 'web' ? 18 : ty === 'bog' ? 22 : ty === 'ice' ? 22 : ty === 'frostvent' ? 18 : 10, t: rnd(1, 5), on: 0 }); } }
  function trapsUpdate(dt) { if (G.transT > 0) return;
    for (const tr of G.traps) { tr.t -= dt;
      if (tr.k === 'spikes') { if (tr.t <= 0) { tr.on = tr.on ? 0 : 1; tr.t = tr.on ? 1 : 3; if (tr.on) SFX('hit'); } if (tr.on) for (const p of G.players) if (!p.down && Math.hypot(p.x - tr.x, p.y - tr.y) < tr.r + 4) hurtPlayer(p, 8 + G.wave * .3); }
      else if (tr.k === 'lava') { for (const p of G.players) if (!p.down && Math.hypot(p.x - tr.x, (p.y - tr.y) * 1.3) < tr.r) hurtPlayer(p, 5 + G.wave * .25); }
      else if (tr.k === 'grave') { if (tr.t <= 0) { tr.t = rnd(9, 13); if (G.enemies.length < maxE()) { const k = 2 + (G.wave > 15 ? 1 : 0); for (let i = 0; i < k; i++) G.portals.push({ x: tr.x + (i - (k - 1) / 2) * 12, y: tr.y + 10, type: MAP.minion, t: .8, m: .8 }); EV({ k: 'puff', x: tr.x, y: tr.y, c: '#7ad05a', n: 8 }); } } }
      else if (tr.k === 'fire') { if (tr.t <= 0) { tr.t = rnd(4.5, 6.5); warn(tr.x, tr.y, 24, 1.1, 10 + G.wave * .5); } }
      else if (tr.k === 'icicle') { if (tr.t <= 0) { tr.t = rnd(3.5, 5.5); for (let i = 0; i < 2; i++) warn(tr.x + rnd(-34, 34), tr.y + rnd(-26, 26), 14, 1, 9 + G.wave * .45); } }
      else if (tr.k === 'frostvent') { if (tr.t <= 0) { tr.on = tr.on ? 0 : 1; tr.t = tr.on ? 2 : rnd(3.5, 5); }
        if (tr.on) for (const p of G.players) if (!p.down && Math.hypot(p.x - tr.x, (p.y - tr.y) * 1.2) < tr.r) hurtPlayer(p, 4 + G.wave * .2); } } }
  /* ---------- événements ---------- */
  function spawnEvent() { let k; do k = EVENT_IDS[(Math.random() * 3) | 0]; while (k === G.lastEv); G.lastEv = k; let x = CX, y = CY + 6;
    for (let tries = 0; tries < 60; tries++) { x = rnd(IN.x0 + 50, IN.x1 - 50); y = rnd(IN.y0 + 40, IN.y1 - 40); if (!G.players.some(p => Math.hypot(p.x - x, p.y - y) < 70) && !G.traps.some(t => Math.hypot(t.x - x, t.y - y) < 40)) break; }
    G.event = { k, x: R(x), y: R(y), life: 40, prog: 0, need: k === 'altar' ? 3 : k === 'merchant' ? 1.5 : 1, price: 15 + G.wave * 2 };
    const T = { altar: ['AUTEL DE BÉNÉDICTION', 'Restez dessus pour recevoir une bénédiction'], merchant: ['MARCHAND AMBULANT', 'Pour ' + G.event.price + ' or : une amélioration pour chacun'], cursed: ['COFFRE MAUDIT', 'Un trésor… gardé par des élites'] }[k];
    EV({ k: 'banner', a: T[0], b: T[1] }); SFX('level'); }
  function useEvent(ev) { G.evUsed++; EV({ k: 'puff', x: ev.x, y: ev.y, c: '#e8c547', n: 16 }); SFX('level');
    if (ev.k === 'altar') { const b = BLESS[(Math.random() * BLESS.length) | 0]; G.bless = { k: b.id, t: 40 }; G.players.forEach(computeStats); if (b.id === 'life') G.players.forEach(q => { if (!q.down) q.hp = q.maxHp; }); EV({ k: 'banner', a: 'BÉNÉDICTION : ' + b.name.toUpperCase(), b: b.d + ' pendant 40 s' }); }
    else if (ev.k === 'merchant') { G.gold -= ev.price; for (const q of G.players) { if (!q.down) heal(q, q.maxHp * .3, true); q.pending++; } EV({ k: 'banner', a: 'MARCHÉ CONCLU !', b: '-' + ev.price + ' or · une amélioration pour chacun' }); }
    else { G.pickups.push({ x: ev.x, y: ev.y + 12, t: 'chest' }); for (let i = 0; i < 5; i++) G.pickups.push({ x: ev.x + rnd(-24, 24), y: ev.y + rnd(-18, 18), t: 'gold', v: 2, life: 30 });
      const k = 2 + nP(); for (let i = 0; i < k; i++) { const a = i * TAU / k; G.portals.push({ x: clamp(ev.x + Math.cos(a) * 50, IN.x0 + 14, IN.x1 - 14), y: clamp(ev.y + Math.sin(a) * 38, IN.y0 + 14, IN.y1 - 14), type: pickType(), t: 1.3, m: 1.3, elite: true }); }
      EV({ k: 'banner', a: 'MALÉDICTION !', b: 'Des élites surgissent du coffre' }); EV({ k: 'shake', v: 5 }); } }
  function eventUpdate(dt) { if (G.bless && (G.bless.t -= dt) <= 0) { G.bless = null; G.players.forEach(computeStats); }
    const ev = G.event; if (!ev) return; ev.life -= dt; const near = G.players.filter(p => !p.down && !p.afk && Math.hypot(p.x - ev.x, p.y - ev.y) < 20);
    if (near.length) ev.prog += dt * (ev.k === 'altar' ? near.length : 1); else ev.prog = Math.max(Math.min(0, ev.prog), ev.prog - dt * .5);
    if (ev.prog >= ev.need) { if (ev.k === 'merchant' && G.gold < ev.price) { ev.prog = -2; EV({ k: 'text', x: ev.x, y: ev.y - 22, s: 'IL FAUT ' + ev.price + ' OR', c: '#ff9a9a' }); SFX('zap'); } else { G.event = null; useEvent(ev); } }
    else if (ev.life <= 0) { G.event = null; EV({ k: 'puff', x: ev.x, y: ev.y, c: '#b070ff', n: 10 }); } }
  function nextZone() {
    G.zone++; MI = WORLD.zones[G.zone % 3]; MAP = MAPS[MI]; G.mi = MI; G.map = MAP.id; G.zoneStart = G.t;
    G.enemies = []; G.eprojs = []; G.projs = []; G.portals = []; G.pickups = []; G.warns = []; G.boss = null; G.mini = null; G.fires = []; G.event = null; genTraps();
    G.players.forEach((p, i) => { const sp = SPAWN[i % 4]; p.x = sp[0]; p.y = sp[1]; if (p.down) { p.down = false; p.hp = p.maxHp * .5; p.rev = 0; } else p.hp = Math.min(p.maxHp, p.hp + p.maxHp * .3); p.inv = 2.5; });
    G.nextWave = G.t + 4; G.spawnT = 2;
    EV({ k: 'zone', z: G.zone, m: MI }); EV({ k: 'banner', a: 'ZONE ' + (G.zone % 3 + 1) + '/3' + (G.zone >= 3 ? ' · CYCLE ' + (Math.floor(G.zone / 3) + 1) : ''), b: MAP.name + ' · ' + TRAP_INFO[TRAP_OF[MAP.id]] }); SFX('level'); }
  function eShoot(x, y, a, spd, dmg, img, r) { if (G.eprojs.length < 160) G.eprojs.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, dmg, img, r: r || 4, life: 5 }); }
  function slam(e, Rr) { EV({ k: 'fx', f: 'ring', x: R(e.x), y: R(e.y), R: R(Rr), l: .4, c: e.col }); EV({ k: 'shake', v: 5 }); SFX('boom');
    for (const p of G.players) if (!p.down && Math.hypot(p.x - e.x, p.y - e.y) < Rr + 6) hurtPlayer(p, e.dmg * 1.2); }
  function bossAI(e, dx, dy, d, dt) { let vx = dx / d, vy = dy / d, sp = e.spd; const n = 1 + e.tier; e.ct -= dt;
    switch (e.type) {
      case 'b_orc':
        if (e.charge > 0) { e.charge -= dt; vx = e.cdx; vy = e.cdy; sp = 175; } else if (e.tele > 0) { e.tele -= dt; sp = 0; if (e.tele <= 0) { e.charge = .75; e.cdx = dx / d; e.cdy = dy / d; } } else if (e.ct <= 0) { e.ct = 4.5; e.tele = .6; }
        break;
      case 'b_lich': {
        if (d < 80) { vx = -vx; vy = -vy; } else if (d < 115) sp *= .25;
        if (e.tele > 0) { e.tele -= dt; sp = 0; if (e.tele <= 0) { const k = 10 + 2 * n, o = Math.random() * TAU; for (let i = 0; i < k; i++) eShoot(e.x, e.y - 6, o + i * TAU / k, 70, e.dmg * .7, 'orb', 4); SFX('zap'); } }
        else if (e.ct <= 0) { e.ct = 3.2; e.tele = .5; }
        e.t2 -= dt; if (e.t2 <= 0) { e.t2 = 8; for (let i = 0; i < 3 + n; i++) { const a = i * TAU / (3 + n); G.portals.push({ x: clamp(e.x + Math.cos(a) * 34, IN.x0 + 14, IN.x1 - 14), y: clamp(e.y + Math.sin(a) * 26, IN.y0 + 14, IN.y1 - 14), type: MAP.minion, t: .9, m: .9 }); } }
        e.tp -= dt; if (d < 42 && e.tp <= 0) { e.tp = 5; EV({ k: 'puff', x: R(e.x), y: R(e.y), c: e.col, n: 14 });
          for (let tries = 0; tries < 20; tries++) { const x = rnd(IN.x0 + 40, IN.x1 - 40), y = rnd(IN.y0 + 40, IN.y1 - 40); if (!G.players.some(p => Math.hypot(p.x - x, p.y - y) < 120) || tries === 19) { e.x = x; e.y = y; break; } }
          EV({ k: 'puff', x: R(e.x), y: R(e.y), c: e.col, n: 14 }); SFX('zap'); }
        break; }
      case 'b_slime': { sp = 0;
        if (e.charge > 0) { e.charge -= dt; vx = e.cdx; vy = e.cdy; sp = 150; if (e.charge <= 0) slam(e, 46); }
        else if (e.tele > 0) { e.tele -= dt; if (e.tele <= 0) { e.charge = .55; e.cdx = dx / d; e.cdy = dy / d; } }
        else if (e.ct <= 0) { e.ct = 1.5; e.tele = .45; }
        const f = e.hp / e.maxHp; if ((e.split < 1 && f < .66) || (e.split < 2 && f < .33)) { e.split++; for (let i = 0; i < 6 + 2 * n; i++) { const a = i * TAU / (6 + 2 * n); G.enemies.push(makeEnemy('slime', clamp(e.x + Math.cos(a) * 30, IN.x0 + 8, IN.x1 - 8), clamp(e.y + Math.sin(a) * 22, IN.y0 + 8, IN.y1 - 8))); } EV({ k: 'puff', x: R(e.x), y: R(e.y), c: e.col, n: 20 }); SFX('boom'); }
        break; }
      case 'b_demon': { const want = d > 115 ? 1 : d < 85 ? -1 : 0, px = -dy / d, py = dx / d; vx = dx / d * want + px * .9; vy = dy / d * want + py * .9; const l = Math.hypot(vx, vy) || 1; vx /= l; vy /= l;
        if (e.tele > 0) { e.tele -= dt; sp *= .4; if (e.tele <= 0) { const k = 3 + 2 * n, base = Math.atan2(dy, dx); for (let i = 0; i < k; i++) eShoot(e.x, e.y, base + (i - (k - 1) / 2) * .2, 125, e.dmg * .8, 'fire', 4); SFX('boom'); } }
        else if (e.ct <= 0) { e.ct = 2.4; e.tele = .35; }
        break; }
      case 'f_dragon': case 'f_lord': case 'f_queen': case 'f_levi': case 'f_trash': case 'f_burger': { const pj = e.type === 'f_queen' ? 'shard' : e.type === 'f_levi' ? 'water' : e.type === 'f_trash' ? 'spit' : 'fire';
        const rage = e.hp < e.maxHp * .5, cd = rage ? 2.2 : 3.2, seq = e.type === 'f_dragon' ? ['breath', 'dash', 'meteors', 'breath', 'summon'] : e.type === 'f_levi' ? ['ring', 'summon', 'breath', 'meteors', 'dash'] : e.type === 'f_trash' ? ['summon', 'breath', 'ring', 'dash', 'meteors'] : e.type === 'f_burger' ? ['dash', 'summon', 'breath', 'meteors', 'ring'] : e.type === 'f_queen' ? ['ring', 'meteors', 'dash', 'breath', 'summon'] : ['ring', 'dash', 'meteors', 'summon', 'ring'];
        if (d < 60 && !e.charge) sp *= .3;
        if (e.burst > 0) { e.t2 -= dt; sp = 0; if (e.t2 <= 0) { e.burst--; e.t2 = .22; const k = rage ? 11 : 9, base = Math.atan2(dy, dx); for (let i = 0; i < k; i++) eShoot(e.x, e.y, base + (i - (k - 1) / 2) * .11, 140, e.dmg * .7, pj, 4); SFX('boom'); } }
        else if (e.charge > 0) { e.charge -= dt; vx = e.cdx; vy = e.cdy; sp = 195; }
        else if (e.tele > 0) { e.tele -= dt; sp = 0;
          if (e.tele <= 0) { const a = e.atk;
            if (a === 'breath') { e.burst = 3; e.t2 = 0; }
            else if (a === 'dash') { e.charge = .8; e.cdx = dx / d; e.cdy = dy / d; }
            else if (a === 'meteors') { const k = (rage ? 8 : 5) + nP(); for (let i = 0; i < k; i++) { const p = G.players.filter(q => !q.down)[i % Math.max(1, G.players.filter(q => !q.down).length)]; const tx = p ? p.x : CX, ty = p ? p.y : CY; warn(tx + (i < nP() ? 0 : rnd(-70, 70)), ty + (i < nP() ? 0 : rnd(-50, 50)), 22, 1.1 + i * .08, e.dmg * 1.1); } SFX('zap'); }
            else if (a === 'summon') { for (let i = 0; i < 4 + nP(); i++) { const ang = i * TAU / (4 + nP()); G.portals.push({ x: clamp(e.x + Math.cos(ang) * 50, IN.x0 + 14, IN.x1 - 14), y: clamp(e.y + Math.sin(ang) * 36, IN.y0 + 14, IN.y1 - 14), type: MAP.minion, t: .9, m: .9 }); } }
            else if (a === 'ring') { for (let w = 0; w < 2; w++) { const k = rage ? 20 : 16, o = w * Math.PI / k; for (let i = 0; i < k; i++) eShoot(e.x, e.y, o + i * TAU / k, 80 + w * 25, e.dmg * .7, pj, 4); } SFX('boom'); EV({ k: 'shake', v: 4 }); } } }
        else if (e.ct <= 0) { e.ct = cd; e.atk = seq[e.step++ % seq.length]; e.tele = e.atk === 'dash' ? .6 : .7; }
        break; }
      case 'b_golem':
        if (e.tele > 0) { e.tele -= dt; sp = 0; if (e.tele <= 0) { slam(e, 64); const k = 6 + 2 * n, o = Math.random() * TAU; for (let i = 0; i < k; i++) eShoot(e.x, e.y, o + i * TAU / k, 105, e.dmg * .8, 'rock', 4); } }
        else if (e.ct <= 0) { e.ct = 4; e.tele = .8; }
        break;
    }
    return [vx, vy, sp]; }


  function hit(e, base, o, p) { if (e.dead) return; const crit = p.critBuff > 0 || Math.random() < critChance(p), X = WX;
    if (X) { base *= X.dm || 1; if (X.kb && o.kb) o = Object.assign({}, o, { kb: o.kb * X.kb }); if (X.slow) e.slow = Math.max(e.slow || 0, X.slow); if (X.poison) { e.pdps = e.pown === p && e.psn > 0 ? Math.max(e.pdps || 0, X.poison) : X.poison; e.psn = 3; e.pown = p; e.psw = curW; }
      if (X.leech && p.hp < p.maxHp) { const s = Math.floor(G.t); if (p.lchS !== s) { p.lchS = s; p.lchN = 0; } if (p.lchN < 4) { p.lchN += .5; p.hp = Math.min(p.maxHp, p.hp + .5); } } }
    if (p.rage > 0) { base *= 1.5; }
    const d = base * p.dmgMul * (.9 + Math.random() * .2) * (crit ? 2 : 1) * (p.hero === 'ysolde' && e.slow > 0 ? 1.25 : 1) * (p.hero === 'hrolf' ? 1 + .8 * (1 - p.hp / p.maxHp) : 1) * (p.hero === 'malric' ? 1 + .03 * G.allies.filter(a => a.owner === p).length : 1); { const eff = Math.min(d, Math.max(0, e.hp)), k = curW || 'other'; p.dmgBy[k] = (p.dmgBy[k] || 0) + eff; p.dmg += eff; } e.hp -= d; e.flash = .08; if ((p.hero === 'hrolf' && p.hp < p.maxHp * .3) || p.rage > 0) p.hp = Math.min(p.maxHp, p.hp + d * .03);
    if (o.kb) { const fx0 = o.fx ?? p.x, fy0 = o.fy ?? p.y; const dx = e.x - fx0, dy = e.y - fy0, l = Math.hypot(dx, dy) || 1; e.kbx += dx / l * o.kb * e.kbRes; e.kby += dy / l * o.kb * e.kbRes; }
    EV({ k: 'num', x: R(e.x), y: R(e.y - e.h * e.sc / 2), v: R(d), c: crit ? 1 : 0 }); SFX('hit'); if (e.hp <= 0) kill(e, p); }
  function kill(e, p) { e.dead = true; G.kills++; p.kills++; if (G.nDie < 25) { G.nDie++; EV({ k: 'die', x: R(e.x), y: R(e.y), t: ETYPE_IDS.indexOf(e.type), f: e.face, s: e.boss ? 0 : e.mini ? 2.2 : e.elite ? 1.5 : 1 }); } EV({ k: 'puff', x: R(e.x), y: R(e.y), c: e.col, n: e.boss ? 40 : 7 });
    const xp = e.boss ? 100 : e.xp; teamXP(xp); EV({ k: 'xp', x: R(e.x), y: R(e.y), n: Math.min(6, 1 + xp) }); SFX('gem');
    if (e.final) G.finalBoss = null;
    if (e.final && !G.inf) { G.boss = null; G.win = true; G.over = true; SFX('level'); EV({ k: 'shake', v: 12 }); EV({ k: 'banner', a: 'VICTOIRE !', b: WORLD.name + ' terminé !' }); return; }
    if (e.boss) G.bossKills++; if (e.elite) G.eliteKills++; if (e.tag) G.tagKills[e.tag] = (G.tagKills[e.tag] || 0) + 1;
    if (e.boss || e.mini) for (const q of G.players) if (!q.down && q.relics.includes('totem')) heal(q, q.maxHp * .3);
    if (G.vs && !e.sent && (e.elite || e.boss)) { const k = e.boss ? 2 : 1; G.sendOut += k; G.sentTotal += k; EV({ k: 'text', x: R(e.x), y: R(e.y - 26), s: 'RENFORTS ENVOYÉS !', c: '#ff9a5a' }); }
    if (e.boss) { G.pickups.push({ x: e.x, y: e.y, t: 'chest', relic: true }); for (let i = 0; i < 5; i++) G.pickups.push({ x: e.x + rnd(-26, 26), y: e.y + rnd(-20, 20), t: 'gold', v: 5 }); if (G.boss === e) G.boss = G.mini && !G.mini.dead ? G.mini : null; SFX('boom'); EV({ k: 'shake', v: 8 }); vacuum();
      if (e === G.gateBoss) { G.gateBoss = null; G.transT = 5; EV({ k: 'banner', a: e.final ? 'BOSS FINAL VAINCU !' : 'ZONE TERMINÉE !', b: 'En route vers : ' + MAPS[WORLD.zones[(G.zone + 1) % 3]].name }); }
      return; }
    if (e.mini) { if (G.boss === e) G.boss = null; if (G.mini === e) G.mini = null; G.pickups.push({ x: e.x, y: e.y, t: 'chest' }); for (let i = 0; i < 4; i++) G.pickups.push({ x: e.x + rnd(-20, 20), y: e.y + rnd(-16, 16), t: 'gold', v: 3, life: 30 });
      if (G.xmas) G.pickups.push({ x: e.x + 10, y: e.y, t: 'gift', life: 30 }); EV({ k: 'banner', a: 'MINI-BOSS VAINCU !', b: e.name }); SFX('boom'); EV({ k: 'shake', v: 5 }); return; }
    if (G.xmas && (e.elite || Math.random() < .005) && G.pickups.length < 60) G.pickups.push({ x: e.x + rnd(-6, 6), y: e.y, t: 'gift', life: 25 });
    if (e.elite) { for (let i = 0; i < 2; i++) G.pickups.push({ x: e.x + rnd(-14, 14), y: e.y + rnd(-10, 10), t: 'gold', v: 2, life: 25 });
      G.pickups.push(Math.random() < .15 ? { x: e.x, y: e.y, t: 'chest' } : { x: e.x, y: e.y, t: 'heart', life: 25 }); EV({ k: 'text', x: R(e.x), y: R(e.y - 16), s: 'ÉLITE VAINCU', c: '#e8c547' }); SFX('boom'); }
    const r = Math.random(), dp = t => { if (G.pickups.length < 40) G.pickups.push({ x: e.x, y: e.y, t, life: 20 }); };
    if (r < .04) { if (MOD !== 'famine') dp(r < .03 ? 'heart' : 'food'); } else if (r < .06) dp('scroll'); else if (r < .064) dp('magnet');
    else if (r < .21 && G.pickups.length < 60) G.pickups.push({ x: e.x + rnd(-4, 4), y: e.y + rnd(-4, 4), t: 'gold', v: Math.max(1, Math.round(e.xp / 3)), life: 20 });
    if (p.hero === 'nyx' && Math.random() < .15 && p.tempW.length < 8 && !p.down) { p.tempW.push({ life: 10 }); heal(p, 2, true); } }
  function vacuum() { for (const k of G.pickups) { if (k.nomag || (G.story && Math.hypot(k.x - G.players[0].x, k.y - G.players[0].y) > 400)) continue; k.mag = true; k.life = undefined; } EV({ k: 'banner', a: 'BOSS VAINCU !', b: 'Tout le butin est récupéré' }); }

  /* ---------- armes ---------- */
  function nearest(x, y, range) { let best = null, bd = range * range; for (const e of G.enemies) { if (e.dead) continue; const d = d2(e, x, y); if (d < bd) { bd = d; best = e; } } return best; }
  function nearestN(p, n, range) { const a = [], r2 = range * range; for (const e of G.enemies) { if (e.dead) continue; const d = d2(e, p.x, p.y); if (d < r2) a.push([d, e]); } a.sort((u, v) => u[0] - v[0]); return a.slice(0, n).map(v => v[1]); }
  function randomEnemy(p, rg) { const r2 = rg * rg, vis = G.enemies.filter(e => !e.dead && d2(e, p.x, p.y) < r2); return vis.length ? vis[(Math.random() * vis.length) | 0] : null; }
  function shoot(p, o) { G.projs.push(Object.assign({ owner: p, x: p.x, y: p.y - 2, rot: 0, r: 4, pierce: 1, kb: 40, hit: new Set(), life: 1 }, o)); }
  function aoe(x, y, Rr, dmg, kb, p) { query(x, y, Rr + 26, e => { if (d2(e, x, y) < (Rr + e.r) ** 2) hit(e, dmg, { kb, fx: x, fy: y }, p); }); }
  function explode(x, y, Rr, dmg, p) { EV({ k: 'fx', f: 'boom', x: R(x), y: R(y), R: R(Rr), l: .3 }); EV({ k: 'puff', x: R(x), y: R(y), c: WX && WX.col || '#ff9a30', n: 8 }); aoe(x, y, Rr, dmg, 90, p); SFX('boom'); }
  const WUP = {
    shield(p, w, dt) { const L = w.lvl, ev = w.evo; const n = ev ? 6 : [1, 2, 2, 3, 3][L - 1], dmg = ev ? 28 : [9, 9, 13, 13, 18][L - 1], rad = (ev ? 36 : [22, 22, 26, 26, 28][L - 1]) * p.area, sp = ev ? 4.6 : (L >= 5 ? 3.8 : 3);
      w.a = (w.a || 0) + sp * dt; w.pos = [];
      for (let i = 0; i < n; i++) { const a = w.a + i * TAU / n, sx = p.x + Math.cos(a) * rad, sy = p.y + Math.sin(a) * rad; w.pos.push([sx, sy]); const key = 'sh' + p.id;
        query(sx, sy, 34, e => { if ((e.ht[key] || 0) <= 0 && d2(e, sx, sy) < (e.r + (ev ? 9 : 6)) ** 2) { e.ht[key] = .45; hit(e, dmg, { kb: ev ? 170 : 90, fx: p.x, fy: p.y }, p); } }); } },
    dagger(p, w, dt) { w.t -= dt; if (w.t > 0) return; const L = w.lvl, ev = w.evo; w.t = (ev ? .55 : [.9, .8, .74, .66, .58][L - 1]) * p.cdMul;
      const dmg = ev ? 18 : [9, 11, 11, 13, 15][L - 1], pierce = ev ? 99 : (L >= 4 ? 2 : 1);
      if (ev) { w.spin = (w.spin || 0) + .2; for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + w.spin; shoot(p, { vx: Math.cos(a) * 250, vy: Math.sin(a) * 250, dmg, pierce, life: .75, img: 'dagger', r: 5 }); } }
      else { const n = [2, 2, 3, 3, 4][L - 1], tg = nearest(p.x, p.y, p.range * 1.1), base = tg ? Math.atan2(tg.y - p.y, tg.x - p.x) : Math.atan2(p.dir.y, p.dir.x);
        for (let i = 0; i < n; i++) { const a = base + (i - (n - 1) / 2) * .17; shoot(p, { vx: Math.cos(a) * 240, vy: Math.sin(a) * 240, dmg, pierce, life: p.range * 1.1 / 240 + .05, img: 'dagger' }); } } },
    arrow(p, w, dt) { const L = w.lvl, ev = w.evo, rm = p.hero === 'orin' ? Math.min(1.4, 1 + .01 * p.lvl) : 1; w.t -= dt;
      if (ev) { w.rain = (w.rain || 0) - dt; if (w.rain <= 0) { w.rain = .6 * p.cdMul; for (let i = 0; i < 3; i++) { const e = randomEnemy(p, p.range * 1.1); if (e) { EV({ k: 'fx', f: 'rain', x: R(e.x), y: R(e.y), l: .18 }); aoe(e.x, e.y, 12 * p.area, 22, 30, p); } } } }
      if (w.t > 0) return; const n = ev ? 5 : [1, 1, 2, 2, 3][L - 1], dmg = ev ? 30 : [12, 15, 15, 20, 23][L - 1], pierce = ev ? 6 : [2, 2, 3, 3, 4][L - 1];
      const tg = nearestN(p, n, p.range * 1.15 * rm); if (!tg.length) { w.t = .15; return; } w.t = (ev ? .7 : [.95, .9, .85, .78, .7][L - 1]) * p.cdMul;
      for (let i = 0; i < n; i++) { const e = tg[i % tg.length]; let a = Math.atan2(e.y - p.y, e.x - p.x); if (i >= tg.length) a += (i - tg.length + 1) * .15 * (i % 2 ? 1 : -1); shoot(p, { vx: Math.cos(a) * 290, vy: Math.sin(a) * 290, dmg, pierce, life: p.range * 1.15 * rm / 290 + .05, img: 'arrow', kb: 30 }); } },
    wisp(p, w, dt) { const L = w.lvl, ev = w.evo, n = ev ? 7 : [2, 2, 3, 3, 4][L - 1], cd = (ev ? .55 : [1, .95, .85, .8, .7][L - 1]) * p.cdMul, dmg = ev ? 15 : [8, 8, 10, 11, 13][L - 1];
      w.a = (w.a || 0) + 1.6 * dt; w.ts = w.ts || []; w.pos = []; const all = n + p.tempW.length;
      for (let i = 0; i < all; i++) { const a = w.a + i * TAU / all, rad = 20 + (i % 2) * 5, x = p.x + Math.cos(a) * rad, y = p.y + Math.sin(a) * rad * .8 - 4; w.pos.push([x, y, i >= n]);
        w.ts[i] = (w.ts[i] ?? rnd(cd)) - dt; if (w.ts[i] <= 0) { const e = nearest(x, y, p.range * .9); if (e) { w.ts[i] = cd; const g = Math.atan2(e.y - y, e.x - x); G.projs.push({ owner: p, x, y, vx: Math.cos(g) * 210, vy: Math.sin(g) * 210, dmg, pierce: ev ? 3 : 1, life: .8, img: 'bolt', r: 3, kb: 20, hit: new Set(), rot: 0 }); } else w.ts[i] = .2; } } },
    fire(p, w, dt) { w.t -= dt; if (w.t > 0) return; const L = w.lvl, ev = w.evo; w.t = (ev ? 1.4 : [2.2, 2, 1.9, 1.7, 1.5][L - 1]) * p.cdMul; const n = ev ? 5 : [1, 1, 2, 2, 3][L - 1], dmg = ev ? 45 : [16, 21, 21, 28, 30][L - 1], Rr = (ev ? 52 : [24, 24, 30, 32, 34][L - 1]) * p.area;
      for (let i = 0; i < n; i++) { const e = randomEnemy(p, p.range * 1.1); if (!e) { w.t = .3; break; } const a = Math.atan2(e.y - p.y, e.x - p.x); shoot(p, { vx: Math.cos(a) * 170, vy: Math.sin(a) * 170, dmg, explode: Rr, life: Math.min(1.4, Math.hypot(e.x - p.x, e.y - p.y) / 170 + .05), img: 'fire', r: 5 }); } },
    bolt(p, w, dt) { w.t -= dt; if (w.t > 0) return; const L = w.lvl, ev = w.evo; w.t = (ev ? .9 : [2, 1.9, 1.8, 1.7, 1.4][L - 1]) * p.cdMul; const n = ev ? 12 : L + 1, dmg = ev ? 34 : [14, 19, 19, 25, 25][L - 1]; let any = false;
      for (let i = 0; i < n; i++) { const e = randomEnemy(p, p.range * 1.1); if (!e) break; any = true; EV({ k: 'fx', f: 'bolt', x: R(e.x), y: R(e.y), l: .16 }); aoe(e.x, e.y, 12 * p.area, dmg, 30, p); } if (any) SFX('zap'); else w.t = .3; },
    aura(p, w, dt) { const L = w.lvl, ev = w.evo; w.r = (ev ? 72 : [30, 36, 36, 44, 52][L - 1]) * p.area; w.t -= dt; if (w.t > 0) return; w.t = .5; const dmg = ev ? 13 : [3, 3, 5, 5, 8][L - 1]; if (ev) heal(p, 1, true);
      query(p.x, p.y, w.r + 26, e => { if (d2(e, p.x, p.y) < (w.r + e.r) ** 2) hit(e, dmg, { kb: 22 }, p); }); },
    axe(p, w, dt) { w.t -= dt; if (w.t > 0) return; const L = w.lvl, ev = w.evo; w.t = (ev ? 1 : [1.6, 1.6, 1.5, 1.5, 1.25][L - 1]) * p.cdMul; const n = ev ? 6 : [1, 2, 2, 3, 3][L - 1], dmg = ev ? 50 : [18, 18, 26, 26, 36][L - 1];
      for (let i = 0; i < n; i++) shoot(p, { vx: p.face * 30 + rnd(-90, 90), vy: -230 - rnd(50), grav: 440, dmg, pierce: 99, life: 1.8, img: 'axe', r: ev ? 10 : 6, big: ev ? 1 : 0, spin: 13 * p.face, kb: 60 }); },
    hammer(p, w, dt) { w.t -= dt; if (w.t > 0) return; const L = w.lvl, ev = w.evo; w.t = (ev ? 1.1 : [1.8, 1.8, 1.7, 1.4, 1.3][L - 1]) * p.cdMul;
      const Rr = (ev ? 78 : [40, 40, 48, 48, 54][L - 1]) * p.area, dmg = ev ? 34 : [12, 16, 16, 20, 24][L - 1], hl = ev ? 8 : [3, 3, 4, 4, 5][L - 1];
      EV({ k: 'fx', f: 'ring', x: R(p.x), y: R(p.y), R: R(Rr), l: .3, c: '#ffe08a' }); aoe(p.x, p.y, Rr, dmg, 110, p);
      const hm = WX && WX.hm != null ? WX.hm : 1; if (hm > 0) for (const q of G.players) if (!q.down && !q.afk && Math.hypot(q.x - p.x, q.y - p.y) < Rr + 20) { const hb = q.hp; heal(q, hl * hm, true); if (q !== p) p.healed += q.hp - hb; }
      if (ev) { for (let i = 0; i < 3; i++) { const e = randomEnemy(p, p.range * 1.1); if (e) { EV({ k: 'fx', f: 'bolt', x: R(e.x), y: R(e.y), l: .16 }); aoe(e.x, e.y, 14, dmg * .8, 30, p); } } SFX('zap'); } },
    frost(p, w, dt) { const L = w.lvl, ev = w.evo;
      if (ev) { w.r = 70 * p.area; w.tk = (w.tk || 0) - dt; if (w.tk <= 0) { w.tk = .4; query(p.x, p.y, w.r + 26, e => { if (d2(e, p.x, p.y) < (w.r + e.r) ** 2) { e.slow = Math.max(e.slow || 0, 1.2); hit(e, 6, {}, p); } }); } }
      w.t -= dt; if (w.t > 0) return; const n = ev ? 5 : [1, 1, 2, 2, 3][L - 1], dmg = ev ? 18 : [10, 13, 13, 16, 18][L - 1], pierce = ev ? 3 : (L >= 4 ? 2 : 1);
      const tg = nearestN(p, n, p.range * 1.1); if (!tg.length) { w.t = .2; return; } w.t = (ev ? .6 : [1, .95, .9, .85, .7][L - 1]) * p.cdMul;
      for (let i = 0; i < n; i++) { const e = tg[i % tg.length]; const a = Math.atan2(e.y - p.y, e.x - p.x) + (i >= tg.length ? (i - tg.length + 1) * .18 : 0); shoot(p, { vx: Math.cos(a) * 220, vy: Math.sin(a) * 220, dmg, pierce, life: p.range * 1.1 / 220 + .05, img: 'ice', r: 4, kb: 15, slow: 2 }); } },
    whip(p, w, dt) { w.t -= dt; if (w.t > 0) return; const L = w.lvl, ev = w.evo; w.t = (ev ? .8 : [1.3, 1.25, 1.2, 1.1, .95][L - 1]) * p.cdMul;
      const dmg = ev ? 42 : [19, 24, 24, 30, 36][L - 1], len = (ev ? 96 : L >= 4 ? 70 : 58) * p.area, hh = ev ? 22 : 15, sides = ev || L >= 3 ? [p.face, -p.face] : [p.face]; let healed = 0;
      sides.forEach((sd, j) => { const x0 = p.x + sd * 6, cx = x0 + sd * len / 2, cy = p.y - 2 - j * 4; EV({ k: 'fx', f: 'slash', x: R(x0), y: R(cy), R: R(sd * len), l: .2, c: ev ? '#ff5a6a' : '#f0e8d8' });
        query(cx, cy, len / 2 + 20, e => { if (Math.abs(e.x - cx) < len / 2 + e.r && Math.abs(e.y - cy) < hh + e.r * .6) { hit(e, dmg, { kb: 70, fx: p.x, fy: p.y }, p); if (ev && healed < 6) { healed++; heal(p, 1, true); } } }); });
      SFX('hit'); },
    bomb(p, w, dt) { w.t -= dt; if (w.t > 0) return; const L = w.lvl, ev = w.evo; w.t = (ev ? 1.6 : [2.4, 2.2, 2.1, 1.9, 1.7][L - 1]) * p.cdMul;
      const n = ev ? 6 : [1, 1, 2, 2, 3][L - 1], dmg = ev ? 50 : [20, 27, 27, 35, 40][L - 1], Rr = (ev ? 42 : [26, 26, 30, 32, 36][L - 1]) * p.area, T = .75, g = 320;
      for (let i = 0; i < n; i++) { let tx, ty; if (ev) { const a = i * TAU / n + G.t; tx = p.x + Math.cos(a) * 70; ty = p.y + Math.sin(a) * 52; } else { const e = randomEnemy(p, p.range * 1.1); if (!e) { w.t = .3; break; } tx = e.x + rnd(-8, 8); ty = e.y + rnd(-8, 8); }
        tx = clamp(tx, IN.x0 + 8, IN.x1 - 8); ty = clamp(ty, IN.y0 + 8, IN.y1 - 8); G.projs.push({ owner: p, x: p.x, y: p.y - 4, vx: (tx - p.x) / T, vy: (ty - p.y + 4) / T - .5 * g * T, grav: g, dmg, explode: Rr, fuse: true, life: T, img: 'bomb', r: 4, pierce: 1, kb: 0, rot: 0, spin: 9, hit: new Set() }); } },
    boomerang(p, w, dt) { w.t -= dt; if (w.t > 0) return; const L = w.lvl, ev = w.evo; w.t = (ev ? 1 : [1.7, 1.6, 1.5, 1.35, 1.25][L - 1]) * p.cdMul;
      const n = ev ? 4 : [1, 1, 2, 2, 3][L - 1], dmg = ev ? 30 : [12, 16, 16, 21, 24][L - 1], sp = ev ? 260 : L >= 4 ? 230 : 200; const tg = nearest(p.x, p.y, p.range); if (!tg && !ev) { w.t = .2; return; }
      const base = tg ? Math.atan2(tg.y - p.y, tg.x - p.x) : Math.atan2(p.dir.y, p.dir.x);
      for (let i = 0; i < n; i++) { const a = base + (i - (n - 1) / 2) * (ev ? TAU / 4 : .35); G.projs.push({ owner: p, x: p.x, y: p.y - 2, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, sp, dmg, boom: true, bt: 0, out: Math.max(.3, p.range * .95 / sp), life: 3, img: 'boomer', r: ev ? 8 : 5, big: ev ? 1 : 0, pierce: 999, kb: 40, rot: 0, spin: 16, hit: new Set() }); } },
    souls(p, w, dt) { const L = w.lvl, ev = w.evo, mx = ev ? 9 : [2, 3, 3, 4, 5][L - 1]; w.t -= dt; if (w.t > 0) return; w.t = (ev ? 1.6 : [4, 3.8, 3.2, 3, 2.6][L - 1]) * p.cdMul;
      if (G.allies.filter(a => a.owner === p).length >= mx) return; const a = rnd(TAU);
      G.allies.push({ owner: p, x: clamp(p.x + Math.cos(a) * 16, IN.x0 + 8, IN.x1 - 8), y: clamp(p.y + Math.sin(a) * 12, IN.y0 + 8, IN.y1 - 8), life: ev ? 14 : 12, dmg: ev ? 22 : [8, 10, 13, 13, 16][L - 1], t: 0, face: 1, evo: ev });
      EV({ k: 'puff', x: R(p.x + Math.cos(a) * 16), y: R(p.y + Math.sin(a) * 12), c: '#8aff9a', n: 8 }); },
    cleave(p, w, dt) { w.t -= dt; if (w.t > 0) return; const L = w.lvl, ev = w.evo; w.t = (ev ? .7 : [1.2, 1.15, 1.1, 1, .9][L - 1]) * p.cdMul;
      const Rr = (ev ? 64 : [42, 42, 48, 52, 56][L - 1]) * p.area, dmg = ev ? 44 : [20, 26, 26, 33, 40][L - 1], dir = Math.atan2(p.dir.y, p.dir.x), half = ev ? Math.PI : 1.75; let healed = 0;
      EV({ k: 'fx', f: 'arc', x: R(p.x), y: R(p.y), R: R(Rr), a: Math.round(dir * 100) / 100, h: ev ? 0 : half, l: .22, c: ev ? '#ff5a4a' : '#e8e0d0' });
      query(p.x, p.y, Rr + 26, e => { const dx = e.x - p.x, dy = e.y - p.y; if (dx * dx + dy * dy > (Rr + e.r) ** 2) return; let da = Math.atan2(dy, dx) - dir; da = Math.atan2(Math.sin(da), Math.cos(da)); if (!ev && Math.abs(da) > half / 2 + .2) return;
        hit(e, dmg, { kb: 120 }, p); if (ev && healed < 5) { healed++; heal(p, 1, true); } }); SFX('hit'); },
    chain(p, w, dt) { w.t -= dt; if (w.t > 0) return; const L = w.lvl, ev = w.evo; w.t = (ev ? .8 : [1.15, 1.1, 1.05, .95, .85][L - 1]) * p.cdMul;
      const jumps = ev ? 10 : [3, 4, 4, 5, 6][L - 1], dmg = ev ? 30 : [17, 19, 24, 24, 30][L - 1]; let any = false;
      for (let c = 0; c < (ev ? 2 : 1); c++) { let e = c === 0 ? nearest(p.x, p.y, p.range * 1.1) : randomEnemy(p, p.range * 1.1), px0 = p.x, py0 = p.y - 6; const done = new Set();
        for (let j = 0; j < jumps && e; j++) { done.add(e); any = true; EV({ k: 'fx', f: 'line', x: R(px0), y: R(py0), x2: R(e.x), y2: R(e.y), l: .2, c: ev ? '#c890ff' : '#9ae0ff' }); hit(e, dmg, { kb: 15 }, p); px0 = e.x; py0 = e.y;
          let nb = null, bd = 90 * 90; query(px0, py0, 90, o => { if (!done.has(o) && !o.dead) { const d = d2(o, px0, py0); if (d < bd) { bd = d; nb = o; } } }); e = nb; } }
      if (any) SFX('zap'); else w.t = .3; },
  };

  /* ---------- choix de niveau ---------- */
  function rollChoices(p) { const pool = [], nW = Object.keys(p.weapons).length;
    const evos = []; for (const id in p.weapons) { const w = p.weapons[id], W = WEAPONS[id]; if (w.lvl >= 5 && !w.evo && W.combo && (p.passives[W.combo] || 0) > 0) evos.push({ k: 'evo', id, combo: W.combo }); }
    for (const id in WEAPONS) { const w = p.weapons[id]; if (WEAPONS[id].hero !== p.hero && !w) continue; if (w) { if (w.lvl < 5) pool.push({ k: 'w', id, l: w.lvl, wt: 3 }); } else if (nW < 6) pool.push({ k: 'w', id, l: 0, wt: 1.4 }); }
    for (const id in PASSIVES) { const l = p.passives[id] || 0; if (l < 5) pool.push({ k: 'p', id, l, wt: l ? 2 : 1.2 }); }
    const out = evos.slice(0, 2); while (out.length < 3 && pool.length) { let s = 0; for (const c of pool) s += c.wt; let r = Math.random() * s, i = 0; for (; i < pool.length; i++) { r -= pool[i].wt; if (r <= 0) break; } const c = pool.splice(Math.min(i, pool.length - 1), 1)[0]; delete c.wt; out.push(c); }
    if (!out.length) out.push({ k: 'food' }); return out; }
  // Relances illimitées : la 1re de chaque montée de niveau est gratuite, les suivantes coûtent de l'or de la partie,
  // de plus en plus cher à chaque relance (base × n) et selon l'avancée de la partie (base = 4 + 1,5 × vague)
  function rerollCost(p) { if (p.rrN <= 0) return 0; const base = (4 + G.wave * 1.5) * p.rrN * (1 - .15 * (p.meta.reroll || 0)) * ((p.meta.mast || 1) >= 10 ? .8 : 1); return Math.max(1, Math.round(base)); }
  function openChoices(p) { p.rrN = 0; p.cs = (p.cs || 0) + 1; p.choices = (p.lvl >= 20 && !p.evoDone) ? [{ k: 'evo', id: p.H.weapon }] : rollChoices(p); p.chooseT = 20; SFX('level', p.id); }
  function reroll(id) { const p = find(id); if (!p || !p.choices || p.choices[0].k === 'evo' && !p.choices[0].combo) return; const c = rerollCost(p);
    if (G.gold < c) { EV({ k: 'text', x: R(p.x), y: R(p.y - 18), s: 'PAS ASSEZ D\'OR', c: '#ff9a9a' }); return; } G.gold -= c; p.rrN++; p.cs++; p.choices = rollChoices(p); p.chooseT = 20; SFX('gem', p.id); }
  function choose(id, i) { const p = find(id); if (!p || !p.choices) return; const c = p.choices[i | 0]; if (!c) return;
    if (c.k === 'w') { if (p.weapons[c.id]) p.weapons[c.id].lvl = Math.min(5, p.weapons[c.id].lvl + 1); else p.weapons[c.id] = { lvl: 1, t: 0 }; }
    else if (c.k === 'p') { p.passives[c.id] = Math.min(5, (p.passives[c.id] || 0) + 1); computeStats(p); if (c.id === 'coeur') heal(p, 20); }
    else if (c.k === 'evo') { const w = p.weapons[c.id]; if (w) { w.lvl = 5; w.evo = true; } if (c.id === p.H.weapon) p.evoDone = true; EV({ k: 'text', x: R(p.x), y: R(p.y - 20), s: WEAPONS[c.id].evo.toUpperCase(), c: '#e8c547' }); SFX('level', p.id); }
    else heal(p, 50);
    p.pending--; p.choices = null; if (p.pending > 0 && !p.down) openChoices(p); }

  /* ---------- boucle ---------- */
  function update(dt) {
    if (G.over || !G.players.length) return;
    if (G.solo && G.players.some(p => p.choices)) return;
    sfxSeen = new Set(); G.t += dt;
    for (const p of G.players) {
      if (p.down) { let near = false; for (const q of G.players) if (q !== p && !q.down && Math.hypot(q.x - p.x, q.y - p.y) < 22) near = true;
        p.rev = near ? p.rev + dt : Math.max(0, p.rev - dt * .5);
        if (p.rev >= 2.5) { { let rv = null, bd = 1e9; for (const q of G.players) if (q !== p && !q.down) { const dd = Math.hypot(q.x - p.x, q.y - p.y); if (dd < bd) { bd = dd; rv = q; } } if (rv) rv.revs++; } p.down = false; p.hp = p.maxHp * .4; p.inv = 2; p.rev = 0; EV({ k: 'text', x: R(p.x), y: R(p.y - 18), s: 'RELEVÉ !', c: '#7cf08a' }); SFX('heal'); }
        continue; }
      if (p.choices && !G.solo) { p.chooseT -= dt; if (p.chooseT <= 0) choose(p.id, 0); }
      const busy = p.choices && !G.solo, mx = busy ? 0 : p.mx, my = busy ? 0 : p.my, ml = Math.hypot(mx, my); p.moving = ml > .1;
      if (p.moving) { p.dir.x = mx / ml; p.dir.y = my / ml; if (Math.abs(mx) > .05) p.face = mx > 0 ? 1 : -1; }
      p.dashCd -= dt; p.skCd -= dt; if (p.rage > 0) p.rage -= dt;
      if (p.dashT > 0) { if (p.relics.includes('ember') && G.fires.length < 80) G.fires.push({ owner: p, x: p.x, y: p.y + 4, life: 2.5, t: 0 }); p.dashT -= dt; p.x = clamp(p.x + p.ddx * 255 * dt, IN.x0 + 6, IN.x1 - 6); p.y = clamp(p.y + p.ddy * 255 * dt, IN.y0 + 4, IN.y1 - 8); p.moving = true; }
      else if (!p.afk) { const ts = trapState(G.traps, p.x, p.y); p.sm = ts.sm; p.ice = ts.ice;
        const rg = p.rage > 0 ? 1.3 : 1, tvx = mx * p.speed * p.sm * rg, tvy = my * p.speed * p.sm * rg; if (p.ice) { const k = Math.min(1, 1.8 * dt); p.ivx += (tvx * 1.15 - p.ivx) * k; p.ivy += (tvy * 1.15 - p.ivy) * k; } else { p.ivx = tvx; p.ivy = tvy; }
        p.x = clamp(p.x + p.ivx * dt, IN.x0 + 6, IN.x1 - 6); p.y = clamp(p.y + p.ivy * dt, IN.y0 + 4, IN.y1 - 8); }
      p.inv -= dt; p.critBuff -= dt; if (p.regen) p.hp = Math.min(p.maxHp, p.hp + p.regen * dt);
      if (p.hero === 'aldric') for (const q of G.players) if (!q.down && Math.hypot(q.x - p.x, q.y - p.y) < 70) { const hb = q.hp; q.hp = Math.min(q.maxHp, q.hp + dt); if (q !== p) p.healed += q.hp - hb; }
      for (const t of p.tempW) t.life -= dt; p.tempW = p.tempW.filter(t => t.life > 0);
      if (p.meta.pet && !p.pet) { const k = PETS.findIndex(x => x.id === p.meta.pet.id); if (k >= 0) p.pet = { k, x: p.x - 14, y: p.y - 6, t: 1, f: 1 }; }
      if (p.pet) petUpdate(p, dt);
    }
    if (G.story) storyTick(dt);
    else {
    if (G.transT > 0) { G.transT -= dt; if (G.transT <= 0) nextZone(); }
    G.hold = (!G.inf && G.wave >= LAST_WAVE) || (G.wave > 0 && isGate(G.wave) && !!G.gateBoss);
    if (G.transT <= 0 && G.t >= G.nextWave) {
      if (G.hold) G.nextWave = G.t + 1;
      else { G.nextWave = G.t + 45; G.wave++;
        if (G.wave % LAST_WAVE === 0) { horde(); spawnFinal(); if (G.inf) G.gateBoss = G.boss; }
        else if (G.wave % 5 === 0) { horde(); spawnBoss(); if (isGate(G.wave)) G.gateBoss = G.boss; }
        else { const wz = [1, 11, 21].includes(wcyc(G.wave)) ? 0 : 1; EV({ k: 'banner', a: 'VAGUE ' + G.wave + (G.inf ? '' : '/' + LAST_WAVE), b: G.wave === 1 ? 'Les monstres sortent des bois…' : wz === 0 ? MAP.name : 'Une horde approche !' }); if (G.wave > 1) horde(); if (G.wave % 5 === 2) spawnEvent(); if (wcyc(G.wave) % 5 === 3) spawnMini(); } } }
    if (G.transT <= 0) G.spawnT -= dt; const iv = Math.max(.05, 1.12 / (1 + G.t / 45) / (1 + .6 * (nP() - 1)) / DF.spawn / (MOD === 'swarm' ? 1.5 : 1)); while (G.spawnT <= 0) { G.spawnT += iv; spawnAtGate(pickType()); }
    for (let i = 0; i < 4; i++) G.gfl[i] -= dt; trapsUpdate(dt); eventUpdate(dt); }
    for (const q of G.portals) { q.t -= dt; if (q.t <= 0) { q.dead = true; if (G.enemies.length < maxE() + 40) { const e = makeEnemy(q.type, q.x, q.y); if (q.elite) mkElite(e); if (q.sent) e.sent = true; G.enemies.push(e); EV({ k: 'puff', x: R(q.x), y: R(q.y), c: '#b070ff', n: 6 }); } } } G.portals = G.portals.filter(q => !q.dead);

    gridBuild();
    for (const e of G.enemies) { if (e.dead) continue; e.flash -= dt; for (const k in e.ht) e.ht[k] -= dt;
      const tp = nearestPlayer(e.x, e.y); if (!tp) break;
      const dx = tp.x - e.x, dy = tp.y - e.y, d = Math.hypot(dx, dy) || 1; let sp = e.spd, vx = dx / d, vy = dy / d; if (e.slow > 0) { e.slow -= dt; sp *= e.boss ? .75 : .5; } if (e.frz > 0) { e.frz -= dt; sp *= e.boss ? .3 : 0; }
      if (e.psn > 0) { e.psn -= dt; e.ptk = (e.ptk || 0) - dt; if (e.ptk <= 0 && e.pown) { e.ptk = .5; curW = e.psw || 'other'; hit(e, e.pdps * .5, {}, e.pown); curW = null; if (e.dead) continue; } }
      if (e.boss) [vx, vy, sp] = bossAI(e, dx, dy, d, dt);
      else if (e.mini) [vx, vy, sp] = miniAI(e, dx, dy, d, dt);
      else if (e.atk) { const mid = e.atk === 'mid', keep = mid ? 70 : 125, reach = mid ? 125 : 195;
        if (mid) { if (d < keep) sp *= .15; } else { if (d < keep - 20) { vx = -vx; vy = -vy; sp *= .8; } else if (d < keep + 30) { const px = -dy / d, py = dx / d, sd = Math.sin(e.ph) > 0 ? 1 : -1; vx = px * sd; vy = py * sd; sp *= .45; } }
        e.sht -= dt; if (e.tele > 0) { e.tele -= dt; sp *= .2; if (e.tele <= 0 && d < reach + 30 && G.eprojs.length < 140) { const a = Math.atan2(dy, dx); eShoot(e.x, e.y - 3, a, mid ? 88 : 108, e.dmg * (mid ? .6 : .7), e.pj, 3); if (e.elite) { eShoot(e.x, e.y - 3, a + .25, mid ? 88 : 108, e.dmg * .6, e.pj, 3); eShoot(e.x, e.y - 3, a - .25, mid ? 88 : 108, e.dmg * .6, e.pj, 3); } } }
        else if (e.sht <= 0 && d < reach) { e.sht = (mid ? 3 : 3.8) * rnd(.85, 1.2); e.tele = .4; } }
      if (e.type === 'bat' || e.type === 'imp' || e.type === 'wraith' || e.type === 'eel' || e.type === 'gull' || e.type === 'frostbat' || e.type === 'icesprite') { const w = Math.sin(G.t * 6 + e.ph) * .6; const ox = -vy * w, oy = vx * w; vx += ox; vy += oy; }
      e.x = clamp(e.x + (vx * sp + e.kbx) * dt, IN.x0 + e.r, IN.x1 - e.r); e.y = clamp(e.y + (vy * sp + e.kby) * dt, IN.y0 + e.r * .5, IN.y1 - e.r * .5);
      const dec = Math.min(1, 9 * dt); e.kbx -= e.kbx * dec; e.kby -= e.kby * dec; if (Math.abs(dx) > 1) e.face = dx < 0 ? -1 : 1;
      for (const p of G.players) if (!p.down && !p.afk && Math.abs(p.x - e.x) < e.r + 7 && Math.abs(p.y - e.y) < e.r + 7 && Math.hypot(p.x - e.x, p.y - e.y) < e.r + 6) hurtPlayer(p, e.dmg); }
    for (const e of G.enemies) { if (e.dead || e.boss) continue; query(e.x, e.y, e.r * 2 + 2, o => { if (o === e) return; const dx = e.x - o.x, dy = e.y - o.y, min = e.r + o.r, dd = dx * dx + dy * dy;
      if (dd < min * min && dd > .01) { const dl = Math.sqrt(dd), push = (min - dl) / dl * .25; if (o.boss) { e.x += dx * push * 2; e.y += dy * push * 2; } else { e.x += dx * push; e.y += dy * push; } } }); }

    for (const p of G.players) { if (p.down || p.afk) continue; for (const id in p.weapons) { const n0 = G.projs.length, W = WEAPONS[id], w = p.weapons[id]; if (!W) continue; curW = id; WX = W; const t0 = w.t; WUP[W.base || id](p, w, dt); if (W.cm && w.t > t0) w.t *= W.cm;
      for (let i = n0; i < G.projs.length; i++) { const b = G.projs[i]; b.w = id; b.wx = W; if (W.vp) b.img = W.vp; if (W.slow) b.slow = Math.max(b.slow || 0, W.slow); } WX = null; } } curW = null;
    curW = 'souls'; for (const a of G.allies) { a.life -= dt; a.t -= dt; if (a.owner.down || !G.players.includes(a.owner)) a.life = 0;
      if (a.life <= 0) { a.dead = true; if (a.evo) { EV({ k: 'fx', f: 'boom', x: R(a.x), y: R(a.y), R: 26, l: .3 }); aoe(a.x, a.y, 26, 30, 80, a.owner); } else EV({ k: 'puff', x: R(a.x), y: R(a.y), c: '#8aff9a', n: 5 }); continue; }
      const e = nearest(a.x, a.y, 140); let tx = a.owner.x, ty = a.owner.y; if (e) { tx = e.x; ty = e.y; }
      const dx = tx - a.x, dy = ty - a.y, d = Math.hypot(dx, dy) || 1; if (e && d < e.r + 6) { if (a.t <= 0) { a.t = .5; hit(e, a.dmg, { kb: 30, fx: a.x, fy: a.y }, a.owner); } } else if (e || d > 26) { a.x += dx / d * 72 * dt; a.y += dy / d * 72 * dt; } if (Math.abs(dx) > 1) a.face = dx < 0 ? -1 : 1; }
    G.allies = G.allies.filter(a => !a.dead);
    curW = 'ember'; for (const f of G.fires) { f.life -= dt; f.t -= dt; if (f.t <= 0) { f.t = .25; query(f.x, f.y, 30, e => { if (d2(e, f.x, f.y) < (10 + e.r) ** 2) hit(e, 4, {}, f.owner); }); } } G.fires = G.fires.filter(f => f.life > 0); curW = null;

    for (const b of G.projs) { curW = b.w || null; WX = b.wx || null; b.life -= dt; if (b.boom) { b.bt += dt; if (b.bt > b.out) { if (!b.back) { b.back = true; b.hit.clear(); } const o = b.owner, dx = o.x - b.x, dy = o.y - 2 - b.y, d = Math.hypot(dx, dy) || 1; b.vx = dx / d * b.sp * 1.1; b.vy = dy / d * b.sp * 1.1; if (d < 10 || o.down) { b.dead = true; continue; } } }
      if (b.grav) b.vy += b.grav * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.spin) b.rot += b.spin * dt; else b.rot = Math.atan2(b.vy, b.vx);
      if (!b.fuse) query(b.x, b.y, b.r + 26, e => { if (b.dead || e.dead || b.hit.has(e)) return; if (d2(e, b.x, b.y) < (e.r + b.r) ** 2) { b.hit.add(e);
        if (b.explode) { explode(b.x, b.y, b.explode, b.dmg, b.owner); b.dead = true; return; } if (b.slow) e.slow = Math.max(e.slow || 0, b.slow); hit(e, b.dmg, { kb: b.kb, fx: b.x - b.vx * .05, fy: b.y - b.vy * .05 }, b.owner); if (--b.pierce <= 0) b.dead = true; } });
      if (!b.boom && !b.fuse && (b.x < IN.x0 - 4 || b.x > IN.x1 + 4 || b.y > IN.y1 + 8 || (!b.grav && b.y < IN.y0 - 12))) b.life = 0;
      if (b.life <= 0 && !b.dead) { if (b.explode) explode(b.x, b.y, b.explode, b.dmg, b.owner); b.dead = true; } }
    curW = null; WX = null; G.projs = G.projs.filter(b => !b.dead); G.enemies = G.enemies.filter(e => !e.dead);
    for (const b of G.eprojs) { b.life -= dt; b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.life <= 0 || b.x < IN.x0 - 6 || b.x > IN.x1 + 6 || b.y < IN.y0 - 12 || b.y > IN.y1 + 6) { b.dead = true; continue; }
      for (const p of G.players) if (!p.down && Math.abs(p.x - b.x) < b.r + 6 && Math.abs(p.y - b.y) < b.r + 7) { if (p.relics.includes('mirror') && Math.random() < .2) { G.projs.push({ owner: p, w: 'mirror', x: b.x, y: b.y, vx: -b.vx * 1.6, vy: -b.vy * 1.6, dmg: 18, pierce: 2, life: 1.2, img: 'bolt', r: 3, kb: 20, rot: 0, hit: new Set() }); EV({ k: 'text', x: R(p.x), y: R(p.y - 16), s: 'RENVOYÉ !', c: '#c8e8ff' }); } else hurtPlayer(p, b.dmg); b.dead = true; break; } }
    G.eprojs = G.eprojs.filter(b => !b.dead);
    for (const w of G.warns) { w.t -= dt; if (w.t <= 0) { w.dead = true; EV({ k: 'fx', f: 'boom', x: R(w.x), y: R(w.y), R: w.R, l: .35 }); EV({ k: 'puff', x: R(w.x), y: R(w.y), c: '#ff8a30', n: 8 }); SFX('boom');
      for (const p of G.players) if (!p.down && Math.hypot(p.x - w.x, p.y - w.y) < w.R + 5) hurtPlayer(p, w.dmg); } }
    G.warns = G.warns.filter(w => !w.dead);

    for (const k of G.pickups) { const tp = nearestPlayer(k.x, k.y); if (!tp) break; const dist = Math.hypot(tp.x - k.x, tp.y - k.y);
      if (!k.mag && !k.nomag && dist < tp.magnet) k.mag = true;
      if (k.mag) { const dx = tp.x - k.x, dy = tp.y - k.y, d = dist || 1; k.sp = (k.sp || 120) + 420 * dt; const st = Math.min(d, (k.sp + tp.speed) * dt); k.x += dx / d * st; k.y += dy / d * st; }
      if (Math.hypot(tp.x - k.x, tp.y - k.y) < 12) { k.dead = true; const p = tp;
        if (k.t === 'food') { heal(p, 30); EV({ k: 'text', x: R(p.x), y: R(p.y - 18), s: '+30 PV', c: '#7cf08a' }); }
        else if (k.t === 'heart') heal(p, 12);
        else if (k.t === 'scroll') { teamXP(6 + G.lvl * 3); EV({ k: 'text', x: R(p.x), y: R(p.y - 18), s: '+XP', c: '#8ac0ff' }); SFX('heal', p.id); }
        else if (k.t === 'magnet') { for (const q of G.pickups) q.mag = true; EV({ k: 'text', x: R(p.x), y: R(p.y - 18), s: 'AIMANT', c: '#ff9a9a' }); SFX('heal', p.id); }
        else if (k.t === 'gold') { G.gold += k.v * DF.gold * (MOD === 'swarm' ? 1.5 : 1) * (p.relics.includes('chalice') ? 1.4 : 1); SFX('gem'); }
        else if (k.t === 'gift') { G.gifts++; const r = (Math.random() * 4) | 0; let txt;
          if (r === 0) { heal(p, p.maxHp * .35); txt = 'CADEAU : SOINS !'; } else if (r === 1) { teamXP(10 + G.lvl * 4); txt = 'CADEAU : EXPÉRIENCE !'; } else if (r === 2) { G.gold += 6 * DF.gold; txt = 'CADEAU : OR !'; }
          else { const b = BLESS[(Math.random() * BLESS.length) | 0]; G.bless = { k: b.id, t: 15 }; G.players.forEach(computeStats); txt = 'CADEAU : ' + b.name.toUpperCase() + ' !'; }
          EV({ k: 'text', x: R(p.x), y: R(p.y - 18), s: txt, c: '#ff6a7a' }); SFX('level', p.id); }
        else if (k.t === 'qitem') { G.qItems[k.tag] = (G.qItems[k.tag] || 0) + 1; EV({ k: 'text', x: R(p.x), y: R(p.y - 18), s: k.label || 'OBJET TROUVÉ !', c: '#9ae0ff' }); EV({ k: 'fx', f: 'ring', x: R(k.x), y: R(k.y), R: 30, l: .4, c: '#9ae0ff' }); SFX('level', p.id); }
        else if (k.t === 'chest' && k.relic) { for (const q of G.players) { if (!q.down) heal(q, q.maxHp * .25); q.pending++; const pool = RELICS.filter(r => !q.relics.includes(r.id));
            if (pool.length && q.relics.length < 6) { const r = pool[(Math.random() * pool.length) | 0]; q.relics.push(r.id); computeStats(q); if (r.id === 'dragon') heal(q, 30, true); EV({ k: 'relic', p: q.id, r: r.id }); EV({ k: 'text', x: R(q.x), y: R(q.y - 26), s: 'RELIQUE : ' + r.name.toUpperCase(), c: '#ffb040' }); } }
          SFX('level'); }
        else if (k.t === 'chest') { for (const q of G.players) { if (!q.down) heal(q, q.maxHp * .25); q.pending++; } EV({ k: 'text', x: R(p.x), y: R(p.y - 18), s: G.players.length > 1 ? 'TRÉSOR POUR TOUS !' : 'TRÉSOR !', c: '#e8c547' }); } }
      else if (k.life !== undefined && (k.life -= dt) <= 0) k.dead = true; }
    G.pickups = G.pickups.filter(k => !k.dead);

    for (const p of G.players) if (p.pending > 0 && !p.choices && !p.down) openChoices(p);
    if (G.story && !G.players.some(p => !p.down && !p.afk)) storyRespawn();
    else if (!G.players.some(p => !p.down && !p.afk)) { G.over = true; SFX('down'); }
  }

  /* ---------- état envoyé aux écrans ---------- */
  function snapshot() {
    const s = { mod: G.mod, gd: Math.floor(G.gold), df: G.diff, inf: G.inf ? 1 : 0, cy: Math.floor(G.zone / 3), M: G.mi, Z: G.zone % 3, WI: G.wi, hold: G.hold ? 1 : 0, tr: G.transT > 0 ? Math.ceil(G.transT) : 0, win: G.win ? 1 : 0, fin: G.finalBoss ? 1 : 0, tm: Math.round(G.t * 100) / 100, w: Math.max(1, G.wave), nw: Math.max(0, Math.ceil(G.nextWave - G.t)), k: G.kills, ov: G.over ? 1 : 0, g: G.gfl.map(v => v > 0 ? Math.min(99, (v * 100) | 0) : 0) };
    s.P = G.players.map(p => { const sh = p.weapons.shield, ws = p.weapons.wisp, au = p.weapons.aura;
      return [p.id, HERO_IDS.indexOf(p.hero), R(p.x), R(p.y), p.face, Math.ceil(p.hp), Math.ceil(p.maxHp), p.lvl,
        (p.moving ? 1 : 0) | (p.inv > 0 ? 2 : 0) | (p.down ? 4 : 0) | (p.choices && !G.solo ? 8 : 0) | (p.critBuff > 0 ? 16 : 0) | (sh && sh.evo ? 32 : 0) | (p.dashT > 0 ? 64 : 0) | (p.afk ? 128 : 0),
        Math.round(p.rev * 10), sh && sh.pos ? sh.pos.flatMap(q => [R(q[0]), R(q[1])]) : 0, ws && ws.pos ? ws.pos.flatMap(q => [R(q[0]), R(q[1]), q[2] ? 1 : 0]) : 0, au && au.r ? R(au.r) : 0, p.name, (() => { let r = 0; for (const id in p.weapons) { const W = WEAPONS[id], w = p.weapons[id]; if (W && (W.base || id) === 'frost' && w.evo) r = Math.max(r, w.r || 0); } return R(r); })(), p.skin, p.meta.mast || 1, p.pet ? p.pet.k + 1 : 0, p.pet ? R(p.pet.x) : 0, p.pet ? R(p.pet.y) : 0, p.pet && p.pet.f < 0 ? 1 : 0]; });
    const E = []; for (const e of G.enemies) { if (e.dead) continue; E.push(e.id, ETYPE_IDS.indexOf(e.type), R(e.x), R(e.y), (e.face < 0 ? 1 : 0) | (e.flash > 0 ? 2 : 0) | (e.tele > 0 || e.mtele > 0 ? 4 : 0) | (e.boss ? 8 : 0) | (e.elite ? 16 : 0) | (e.mini ? 32 : 0), e.elite || e.mini ? Math.max(1, Math.round(e.hp / e.maxHp * 100)) : 0); } s.E = E;
    const T = []; for (const tr of G.traps) T.push(TRAP_IDS.indexOf(tr.k), tr.x, tr.y, tr.k === 'spikes' ? tr.on : tr.k === 'grave' ? (tr.t < 1.5 ? 1 : 0) : tr.k === 'fire' || tr.k === 'icicle' ? (tr.t < 1.3 ? 1 : 0) : tr.k === 'frostvent' ? tr.on : 0); s.T = T;
    const ev = G.event; s.X = ev ? [EVENT_IDS.indexOf(ev.k), ev.x, ev.y, Math.round(clamp(ev.prog / ev.need, 0, 1) * 100), Math.ceil(ev.life), ev.price] : 0;
    s.bl = G.bless ? [BLESS.findIndex(b => b.id === G.bless.k), Math.ceil(G.bless.t)] : 0;
    s.B = G.boss ? Math.max(0, Math.round(G.boss.hp / G.boss.maxHp * 100)) : -1; s.BN = G.boss ? (G.boss.mini ? -1 : G.boss.bi) : -1; s.BMN = G.boss ? (G.boss.mini ? G.boss.name : G.boss.bname || 0) : 0; s.BMI = G.boss && G.boss.mini ? 1 : 0; s.xm = G.xmas ? 1 : 0; s.A = G.allies.flatMap(a => [R(a.x), R(a.y), a.face, a.evo ? 1 : 0]); s.F = G.fires.flatMap(f => [R(f.x), R(f.y)]);
    const Wn = []; for (const w of G.warns) Wn.push(R(w.x), R(w.y), w.R, Math.round((1 - w.t / w.m) * 100)); s.W = Wn;
    const Q = []; for (const b of G.eprojs) Q.push(EPROJ_IDS.indexOf(b.img), R(b.x), R(b.y)); s.Q = Q;
    const Pr = []; for (const b of G.projs) Pr.push(PROJ_IDS.indexOf(b.img), R(b.x), R(b.y), Math.round(b.rot * 100)); s.R = Pr;
    const K = []; for (const k of G.pickups) K.push(PICK_IDS.indexOf(k.t), R(k.x), R(k.y), k.life !== undefined && k.life < 4 ? 1 : 0); s.K = K;
    const O = []; for (const q of G.portals) O.push(R(q.x), R(q.y), Math.round((1 - Math.max(0, q.t) / q.m) * 100)); s.O = O;
    s.V = G.ev; G.ev = []; G.nNum = 0; G.nDie = 0; return s;
  }
  // mode versus : l'équipe adverse nous envoie des monstres
  function receive(n) { n = Math.max(1, Math.min(6, n | 0)); G.recv += n; let tries = 0, made = 0; const t = pickType();
    while (made < n * 6 && tries++ < 400) { const sd = (Math.random() * 4) | 0; let x, y;
      if (sd === 0) { x = rnd(IN.x0 + 14, IN.x1 - 14); y = IN.y0 + 14; } else if (sd === 1) { x = rnd(IN.x0 + 14, IN.x1 - 14); y = IN.y1 - 14; } else if (sd === 2) { x = IN.x0 + 14; y = rnd(IN.y0 + 14, IN.y1 - 14); } else { x = IN.x1 - 14; y = rnd(IN.y0 + 14, IN.y1 - 14); }
      if (G.players.some(p => Math.hypot(x - p.x, y - p.y) < 70)) continue; G.portals.push({ x, y, type: t, t: 1.2, m: 1.2, elite: made % 6 === 0, sent: true }); made++; }
    EV({ k: 'banner', a: 'RENFORTS ENNEMIS !', b: "L'équipe adverse vous envoie " + made + ' monstres' }); EV({ k: 'shake', v: 4 }); SFX('boss'); }
  function report(p) { return { dmg: Math.round(p.dmg), taken: Math.round(p.taken), healed: Math.round(p.healed), revs: p.revs, sk: p.nSkill | 0, dsh: p.nDash | 0, ev: Object.keys(p.weapons).filter(k => p.weapons[k].evo), by: Object.entries(p.dmgBy).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => [k, Math.round(v)]) }; }
  function meState(id) { const p = find(id); if (!p) return null;
    return { id, rg: Math.round(p.range * (p.hero === 'orin' ? Math.min(1.4, 1 + .01 * p.lvl) : 1)), rr: p.choices ? p.rrN : 0, rc: p.choices ? rerollCost(p) : 0, gd: Math.floor(G.gold), dc: Math.max(0, Math.round(p.dashCd / (p.dashMax || 2.2) * 100)), sc: Math.max(0, Math.round(p.skCd / (SKILLS[p.hero] ? SKILLS[p.hero].cd : 10) * 100)), sct: Math.max(0, Math.ceil(p.skCd)), rage: p.rage > 0 ? 1 : 0, rel: p.relics, lvl: G.lvl,  xp: Math.floor(G.xp / G.xpNext * 100), xm: Math.round(xpMul(G.lvl) * 100) / 100, sp: p.speed,  kills: p.kills,
      w: Object.entries(p.weapons).map(([k, w]) => [k, w.lvl, w.evo ? 1 : 0]), ps: Object.entries(p.passives), ch: p.choices, cs: p.cs || 0, ct: p.choices ? Math.ceil(p.chooseT) : 0 }; }

  genTraps(); if (G.story) G.traps = [];
  return { G, spawnQ, placeItem, storyCfg, storyState, storyRestore, receive, report, addPlayer, removePlayer, setInput, reroll, dash, skill, setAfk, emote, choose, update, snapshot, meState };
}

return { PETS, PET_XP, PET_STAT, petLevel, SKILLS, createGame, xpFor, MAST_XP, mastLevel, MAST_BONUS, RELICS, isXmas, MODS, SKINS, dailyOf, trapState, DIFFS, TRAP_IDS, TRAP_INFO, EVENT_IDS, BLESS, SHOP, cleanMeta, MAPS, WORLDS, LAST_WAVE, BOSSES, EPROJ_IDS, HEROES, HERO_IDS, WEAPONS, PASSIVES, ETYPES, ETYPE_IDS, PROJ_IDS, PICK_IDS, GATES, AW, AH, ARW, ARH, CX, CY, IN };
});
