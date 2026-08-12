/**
 * Podatki o 22 živalih zbirke (20 dinozavrov + 1 pterozaver + 1 morski plazilec).
 *
 * Te številke NAPAJAJO MATEMATIČNE NALOGE, zato so preverjene ob paleontoloških
 * virih; celoten seznam virov in razhajanj med ocenami je v `dev/dino-sources.md`.
 * Nobene številke ne spreminjaj brez sočasnega popravka virov in mostičkov.
 *
 * ── Dogovori o merah ────────────────────────────────────────────────
 *  lengthM   dolžina od gobca do konca repa (pri Pteranodonu dolžina telesa,
 *            NE razpon kril; pri Mozazavru dolžina telesa).
 *  heightM   višina hrbta nad tlemi v naravni drži — boki pri dvonožcih,
 *            pleča pri četveronožcih. Pri dolgovratih (sauropodi, Terizinozaver,
 *            Plateozaver, Brahiozaver) je to višina glave pri običajni drži.
 *            Pri Pteranodonu višina stoje na tleh, pri Mozazavru globina trupa.
 *            To je NAJMANJ natančna od treh mer in se NE uporablja v računih.
 *  weightKg  masa odraslega osebka, srednja vrednost objavljenih ocen.
 *  mya       [starejša meja, mlajša meja] v milijonih let nazaj.
 *  group     poštena taksonomija — Pteranodon in Mozazaver NISTA dinozavra.
 *
 * ── Mostiček (benchmark) ────────────────────────────────────────────
 * Vsak mostiček ima obliko "… kot N <sidro>", kjer je <sidro> ena od
 * primerjav v BENCHMARK_ANCHORS. Račun mora držati na ±15 % glede na
 * `lengthM` oz. `weightKg`; preverja ga `dev/contact-sheet.html`.
 *
 * Poti do slik so relativne na `assets/img/`.
 */

/**
 * Sidra za mostičke. `dim` pove, s katerim podatkom se mostiček primerja,
 * `stems` pa so pregibne osnove besed, po katerih sidro prepoznamo v besedilu.
 * Osnove se preverjajo od najdaljše proti najkrajši, da "avtobus" ne pade v "avt".
 */
export const BENCHMARK_ANCHORS = [
  { key: 'avtobus',  dim: 'length', value: 12,   stems: { sl: ['avtobus'], en: ['bus'] } },
  { key: 'avto',     dim: 'length', value: 4.2,  stems: { sl: ['avt'], en: ['car'] } },
  { key: 'postelja', dim: 'length', value: 2,    stems: { sl: ['postelj'], en: ['bed'] } },
  { key: 'ocka',     dim: 'length', value: 1.7,  stems: { sl: ['očk'], en: ['dad'] } },
  { key: 'otrok',    dim: 'length', value: 1.2,  stems: { sl: ['otro'], en: ['kid'] } },

  { key: 'slon',     dim: 'weight', value: 5000, stems: { sl: ['slon'], en: ['elephant'] } },
  { key: 'konj',     dim: 'weight', value: 500,  stems: { sl: ['konj'], en: ['horse'] } },
  { key: 'medved',   dim: 'weight', value: 250,  stems: { sl: ['medved'], en: ['bear'] } },
  { key: 'pes',      dim: 'weight', value: 30,   stems: { sl: ['pes', 'psa', 'psi', 'psov'], en: ['dog'] } },
  { key: 'macka',    dim: 'weight', value: 4,    stems: { sl: ['mačk'], en: ['cat'] } },
  { key: 'kokos',    dim: 'weight', value: 1.5,  stems: { sl: ['kokoš'], en: ['hen'] } }
];

export const DINOS = [
  {
    id: 'tyrannosaurus',
    name: { sl: 'Tiranozaver', en: 'Tyrannosaurus' },
    latin: 'Tyrannosaurus rex',
    diet: 'carnivore',
    lengthM: 12.3, heightM: 3.9, weightKg: 8000,
    period: 'cretaceous', mya: [69, 66],
    group: 'dinosaur',
    fact: {
      sl: 'Njegov največji zob je bil s korenino vred dolg približno 30 centimetrov.',
      en: 'Its biggest tooth, root and all, was about 30 centimetres long.'
    },
    benchmark: {
      sl: 'Dolg kot 7 očkov, ki bi legli drug za drugim.',
      en: 'As long as 7 dads lying in a row.'
    },
    image: 'dinos/tyrannosaurus.webp',
    silhouette: 'dinos/tyrannosaurus-sil.svg'
  },
  {
    id: 'triceratops',
    name: { sl: 'Triceratops', en: 'Triceratops' },
    latin: 'Triceratops horridus',
    diet: 'herbivore',
    lengthM: 8, heightM: 3, weightKg: 8000,
    period: 'cretaceous', mya: [69, 66],
    group: 'dinosaur',
    fact: {
      sl: 'Njegova lobanja z rogovi je merila do 2,5 metra — ena največjih glav med kopenskimi živalmi.',
      en: 'Its horned skull reached 2.5 metres — one of the biggest heads of any land animal.'
    },
    benchmark: {
      sl: 'Težak kot 16 konj.',
      en: 'As heavy as 16 horses.'
    },
    image: 'dinos/triceratops.webp',
    silhouette: 'dinos/triceratops-sil.svg'
  },
  {
    id: 'velociraptor',
    name: { sl: 'Velociraptor', en: 'Velociraptor' },
    latin: 'Velociraptor mongoliensis',
    diet: 'carnivore',
    lengthM: 1.8, heightM: 0.5, weightKg: 17,
    period: 'cretaceous', mya: [75, 71],
    group: 'dinosaur',
    fact: {
      sl: 'Na kosteh njegovih rok so našli sledi peres — bil je pernat in velik približno kot puran.',
      en: 'Bumps on its arm bones show it had feathers — it was about the size of a turkey.'
    },
    benchmark: {
      sl: 'Težak kot 4 mačke.',
      en: 'As heavy as 4 cats.'
    },
    image: 'dinos/velociraptor.webp',
    silhouette: 'dinos/velociraptor-sil.svg'
  },
  {
    id: 'stegosaurus',
    name: { sl: 'Stegozaver', en: 'Stegosaurus' },
    latin: 'Stegosaurus stenops',
    diet: 'herbivore',
    lengthM: 6.5, heightM: 3.3, weightKg: 3500,
    period: 'jurassic', mya: [155, 145],
    group: 'dinosaur',
    fact: {
      sl: 'Na hrbtu je imel 17 kostnih plošč, na repu pa štiri dolge bodice.',
      en: 'It had 17 bony plates along its back and four long spikes on its tail.'
    },
    benchmark: {
      sl: 'Težak kot 7 konj.',
      en: 'As heavy as 7 horses.'
    },
    image: 'dinos/stegosaurus.webp',
    silhouette: 'dinos/stegosaurus-sil.svg'
  },
  {
    id: 'brachiosaurus',
    name: { sl: 'Brahiozaver', en: 'Brachiosaurus' },
    latin: 'Brachiosaurus altithorax',
    diet: 'herbivore',
    lengthM: 20, heightM: 12, weightKg: 35000,
    period: 'jurassic', mya: [155, 150],
    group: 'dinosaur',
    fact: {
      sl: 'Sprednje noge je imel daljše od zadnjih, zato se je njegovo telo dvigalo naprej kot pri žirafi.',
      en: 'Its front legs were longer than its back legs, so it sloped upwards like a giraffe.'
    },
    benchmark: {
      sl: 'Težak kot 7 slonov.',
      en: 'As heavy as 7 elephants.'
    },
    image: 'dinos/brachiosaurus.webp',
    silhouette: 'dinos/brachiosaurus-sil.svg'
  },
  {
    id: 'diplodocus',
    name: { sl: 'Diplodok', en: 'Diplodocus' },
    latin: 'Diplodocus carnegii',
    diet: 'herbivore',
    lengthM: 25, heightM: 4, weightKg: 13000,
    period: 'jurassic', mya: [152, 149],
    group: 'dinosaur',
    fact: {
      sl: 'Skoraj polovica njegove dolžine je bil rep — v njem je bilo okoli 80 vretenc.',
      en: 'Almost half its length was tail — with around 80 bones inside it.'
    },
    benchmark: {
      sl: 'Dolg kot 2 avtobusa.',
      en: 'As long as 2 buses.'
    },
    image: 'dinos/diplodocus.webp',
    silhouette: 'dinos/diplodocus-sil.svg'
  },
  {
    id: 'allosaurus',
    name: { sl: 'Alozaver', en: 'Allosaurus' },
    latin: 'Allosaurus fragilis',
    diet: 'carnivore',
    lengthM: 8.5, heightM: 2.4, weightKg: 2000,
    period: 'jurassic', mya: [155, 145],
    group: 'dinosaur',
    fact: {
      sl: 'V kamnolomu Cleveland-Lloyd v Utahu so na enem samem mestu našli ostanke več kot 46 alozavrov.',
      en: 'One quarry in Utah held the bones of more than 46 Allosaurus in a single spot.'
    },
    benchmark: {
      sl: 'Dolg kot 5 očkov.',
      en: 'As long as 5 dads.'
    },
    image: 'dinos/allosaurus.webp',
    silhouette: 'dinos/allosaurus-sil.svg'
  },
  {
    id: 'compsognathus',
    name: { sl: 'Kompsognat', en: 'Compsognathus' },
    latin: 'Compsognathus longipes',
    diet: 'carnivore',
    lengthM: 1.25, heightM: 0.29, weightKg: 3,
    period: 'jurassic', mya: [151, 145],
    group: 'dinosaur',
    fact: {
      sl: 'V trebuhu enega osebka so našli celega kuščarja — njegov zadnji obrok.',
      en: 'One fossil still had a whole lizard in its belly — its last meal.'
    },
    benchmark: {
      sl: 'Težak kot 2 kokoši.',
      en: 'As heavy as 2 hens.'
    },
    image: 'dinos/compsognathus.webp',
    silhouette: 'dinos/compsognathus-sil.svg'
  },
  {
    id: 'spinosaurus',
    name: { sl: 'Spinozaver', en: 'Spinosaurus' },
    latin: 'Spinosaurus aegyptiacus',
    diet: 'carnivore',
    lengthM: 14, heightM: 2.4, weightKg: 7400,
    period: 'cretaceous', mya: [100, 94],
    group: 'dinosaur',
    fact: {
      sl: 'Na hrbtu je nosil jadro iz kostnih trnov, visokih do 1,6 metra, in veliko časa lovil ribe v vodi.',
      en: 'It carried a sail of bony spines up to 1.6 metres tall and hunted fish in the water.'
    },
    benchmark: {
      sl: 'Dolg kot 8 očkov.',
      en: 'As long as 8 dads.'
    },
    image: 'dinos/spinosaurus.webp',
    silhouette: 'dinos/spinosaurus-sil.svg'
  },
  {
    id: 'giganotosaurus',
    name: { sl: 'Gigantozaver', en: 'Giganotosaurus' },
    latin: 'Giganotosaurus carolinii',
    diet: 'carnivore',
    lengthM: 12.5, heightM: 3.6, weightKg: 8000,
    period: 'cretaceous', mya: [111, 106],
    group: 'dinosaur',
    fact: {
      sl: 'Našel ga je Rubén Carolini, ki fosilov ni iskal poklicno — dinozaver zato nosi njegovo ime.',
      en: 'It was found by Rubén Carolini, a hobby fossil hunter — so the dinosaur carries his name.'
    },
    benchmark: {
      sl: 'Dolg kot 3 avti, postavljeni drug za drugim.',
      en: 'As long as 3 cars parked in a row.'
    },
    image: 'dinos/giganotosaurus.webp',
    silhouette: 'dinos/giganotosaurus-sil.svg'
  },
  {
    id: 'ankylosaurus',
    name: { sl: 'Ankilozaver', en: 'Ankylosaurus' },
    latin: 'Ankylosaurus magniventris',
    diet: 'herbivore',
    lengthM: 8, heightM: 1.7, weightKg: 5000,
    period: 'cretaceous', mya: [68, 66],
    group: 'dinosaur',
    fact: {
      sl: 'Na koncu repa je imel kostni kij, s katerim je lahko napadalcu zlomil nogo.',
      en: 'Its tail ended in a bony club heavy enough to break an attacker’s leg.'
    },
    benchmark: {
      sl: 'Težak kot 1 odrasel slon.',
      en: 'As heavy as 1 grown elephant.'
    },
    image: 'dinos/ankylosaurus.webp',
    silhouette: 'dinos/ankylosaurus-sil.svg'
  },
  {
    id: 'parasaurolophus',
    name: { sl: 'Parazavrolof', en: 'Parasaurolophus' },
    latin: 'Parasaurolophus walkeri',
    diet: 'herbivore',
    lengthM: 9.5, heightM: 2.6, weightKg: 5000,
    period: 'cretaceous', mya: [77, 73],
    group: 'dinosaur',
    fact: {
      sl: 'Votli greben na glavi je bil dolg 1,6 metra in je deloval kot trobenta za globoke zvoke.',
      en: 'The hollow crest on its head was 1.6 metres long and worked like a trumpet.'
    },
    benchmark: {
      sl: 'Dolg kot 5 postelj.',
      en: 'As long as 5 beds.'
    },
    image: 'dinos/parasaurolophus.webp',
    silhouette: 'dinos/parasaurolophus-sil.svg'
  },
  {
    id: 'iguanodon',
    name: { sl: 'Igvanodon', en: 'Iguanodon' },
    latin: 'Iguanodon bernissartensis',
    diet: 'herbivore',
    lengthM: 10, heightM: 2.7, weightKg: 3500,
    period: 'cretaceous', mya: [126, 122],
    group: 'dinosaur',
    fact: {
      sl: 'Palec je imel spremenjen v koničasto bodico — prvi raziskovalci so mu jo pomotoma postavili na nos.',
      en: 'Its thumb was a sharp spike — the first scientists put it on the nose by mistake.'
    },
    benchmark: {
      sl: 'Dolg kot 6 očkov.',
      en: 'As long as 6 dads.'
    },
    image: 'dinos/iguanodon.webp',
    silhouette: 'dinos/iguanodon-sil.svg'
  },
  {
    id: 'pachycephalosaurus',
    name: { sl: 'Pahicefalozaver', en: 'Pachycephalosaurus' },
    latin: 'Pachycephalosaurus wyomingensis',
    diet: 'herbivore',
    lengthM: 4.5, heightM: 1.4, weightKg: 400,
    period: 'cretaceous', mya: [70, 66],
    group: 'dinosaur',
    fact: {
      sl: 'Kost na vrhu njegove glave je bila debela do 25 centimetrov.',
      en: 'The bone on top of its head was up to 25 centimetres thick.'
    },
    benchmark: {
      sl: 'Dolg kot 1 avto.',
      en: 'As long as 1 car.'
    },
    image: 'dinos/pachycephalosaurus.webp',
    silhouette: 'dinos/pachycephalosaurus-sil.svg'
  },
  {
    id: 'protoceratops',
    name: { sl: 'Protoceratops', en: 'Protoceratops' },
    latin: 'Protoceratops andrewsi',
    diet: 'herbivore',
    lengthM: 2, heightM: 0.6, weightKg: 85,
    period: 'cretaceous', mya: [75, 71],
    group: 'dinosaur',
    fact: {
      sl: 'Našli so fosil, na katerem se protoceratops in velociraptor borita — sredi boja ju je zasul pesek.',
      en: 'One fossil shows a Protoceratops and a Velociraptor locked in a fight, buried by sand.'
    },
    benchmark: {
      sl: 'Težak kot 3 veliki psi.',
      en: 'As heavy as 3 big dogs.'
    },
    image: 'dinos/protoceratops.webp',
    silhouette: 'dinos/protoceratops-sil.svg'
  },
  {
    id: 'argentinosaurus',
    name: { sl: 'Argentinozaver', en: 'Argentinosaurus' },
    latin: 'Argentinosaurus huinculensis',
    diet: 'herbivore',
    lengthM: 33, heightM: 7.3, weightKg: 75000,
    period: 'cretaceous', mya: [107, 105],
    group: 'dinosaur',
    fact: {
      sl: 'Eno samo vretence iz njegovega hrbta je visoko 159 centimetrov — skoraj kot odrasel človek.',
      en: 'A single backbone from it stands 159 centimetres tall — nearly as tall as a grown-up.'
    },
    benchmark: {
      sl: 'Težak kot 15 slonov.',
      en: 'As heavy as 15 elephants.'
    },
    image: 'dinos/argentinosaurus.webp',
    silhouette: 'dinos/argentinosaurus-sil.svg'
  },
  {
    id: 'therizinosaurus',
    name: { sl: 'Terizinozaver', en: 'Therizinosaurus' },
    latin: 'Therizinosaurus cheloniformis',
    diet: 'herbivore',
    lengthM: 9.5, heightM: 4.5, weightKg: 5000,
    period: 'cretaceous', mya: [72, 68],
    group: 'dinosaur',
    fact: {
      sl: 'Njegovi kremplji so bili dolgi do 52 centimetrov — najdaljši med vsemi znanimi živalmi.',
      en: 'Its claws grew to 52 centimetres — the longest of any animal we know of.'
    },
    benchmark: {
      sl: 'Težak kot 20 medvedov.',
      en: 'As heavy as 20 bears.'
    },
    image: 'dinos/therizinosaurus.webp',
    silhouette: 'dinos/therizinosaurus-sil.svg'
  },
  {
    id: 'gallimimus',
    name: { sl: 'Galimim', en: 'Gallimimus' },
    latin: 'Gallimimus bullatus',
    diet: 'omnivore',
    lengthM: 6, heightM: 1.9, weightKg: 450,
    period: 'cretaceous', mya: [72, 68],
    group: 'dinosaur',
    fact: {
      sl: 'Tekel je okoli 50 kilometrov na uro — hitreje, kot vozijo avtomobili v mestu.',
      en: 'It could run about 50 kilometres an hour — faster than cars go in town.'
    },
    benchmark: {
      sl: 'Težak kot 1 konj.',
      en: 'As heavy as 1 horse.'
    },
    image: 'dinos/gallimimus.webp',
    silhouette: 'dinos/gallimimus-sil.svg'
  },
  {
    id: 'plateosaurus',
    name: { sl: 'Plateozaver', en: 'Plateosaurus' },
    latin: 'Plateosaurus trossingensis',
    diet: 'herbivore',
    lengthM: 8, heightM: 3, weightKg: 2000,
    period: 'triassic', mya: [214, 204],
    group: 'dinosaur',
    fact: {
      sl: 'V Trossingenu v Nemčiji so na enem najdišču izkopali na desetine njegovih okostij.',
      en: 'Dozens of its skeletons were dug out of a single site at Trossingen in Germany.'
    },
    benchmark: {
      sl: 'Težak kot 4 konji.',
      en: 'As heavy as 4 horses.'
    },
    image: 'dinos/plateosaurus.webp',
    silhouette: 'dinos/plateosaurus-sil.svg'
  },
  {
    id: 'eoraptor',
    name: { sl: 'Eoraptor', en: 'Eoraptor' },
    latin: 'Eoraptor lunensis',
    diet: 'omnivore',
    lengthM: 1.25, heightM: 0.4, weightKg: 10,
    period: 'triassic', mya: [231, 229],
    group: 'dinosaur',
    fact: {
      sl: 'Sodi med prve dinozavre na svetu. V gobcu je imel dve vrsti zob — ostre in listaste.',
      en: 'One of the very first dinosaurs. It had two kinds of teeth — sharp ones and leaf-shaped ones.'
    },
    benchmark: {
      sl: 'Težak kot 7 kokoši.',
      en: 'As heavy as 7 hens.'
    },
    image: 'dinos/eoraptor.webp',
    silhouette: 'dinos/eoraptor-sil.svg'
  },
  {
    id: 'pteranodon',
    name: { sl: 'Pteranodon', en: 'Pteranodon' },
    latin: 'Pteranodon longiceps',
    diet: 'carnivore',
    lengthM: 1.8, heightM: 1.8, weightKg: 25,
    period: 'cretaceous', mya: [86, 78],
    group: 'pterosaur',
    fact: {
      sl: 'Ni bil dinozaver, ampak leteči plazilec — pterozaver. Krila je razpel čez 6 metrov, v želodcu enega pa so našli ribje kosti.',
      en: 'Not a dinosaur but a flying reptile — a pterosaur. Its wings spanned over 6 metres, and one had fish bones in its stomach.'
    },
    benchmark: {
      sl: 'Težak kot 6 mačk, čeprav je imel ogromna krila.',
      en: 'As heavy as 6 cats, even with those huge wings.'
    },
    image: 'dinos/pteranodon.webp',
    silhouette: 'dinos/pteranodon-sil.svg'
  },
  {
    id: 'mosasaurus',
    name: { sl: 'Mozazaver', en: 'Mosasaurus' },
    latin: 'Mosasaurus hoffmannii',
    diet: 'carnivore',
    lengthM: 12, heightM: 1.5, weightKg: 10000,
    period: 'cretaceous', mya: [83, 66],
    group: 'marine-reptile',
    fact: {
      sl: 'Ni bil dinozaver, ampak morski plazilec in sorodnik kuščarjev. Prvo lobanjo so našli že leta 1764.',
      en: 'Not a dinosaur but a sea reptile, a relative of lizards. The first skull was found back in 1764.'
    },
    benchmark: {
      sl: 'Težak kot 2 slona.',
      en: 'As heavy as 2 elephants.'
    },
    image: 'dinos/mosasaurus.webp',
    silhouette: 'dinos/mosasaurus-sil.svg'
  }
];

/** Hitro iskanje po id-ju. */
export const DINO_BY_ID = new Map(DINOS.map((d) => [d.id, d]));

/** Vrne vnos ali `null` — nikoli ne vrže, da neznan id ne podre runde. */
export function getDino(id) {
  return DINO_BY_ID.get(id) || null;
}

/** Vsi id-ji v vrstnem redu zbirke (stabilen vrstni red za žrebanje nagrad). */
export const DINO_IDS = DINOS.map((d) => d.id);
