import type {
  GraphicsQuality,
  InventoryItem,
  LandmarkDef,
  MissionTask,
  NpcDef,
  SaveData,
  StudySlide,
} from '../types/game';

export interface GlbAssetSpec {
  key: string;
  label: string;
  url: string;
  category:
    | 'hero'
    | 'house'
    | 'wall'
    | 'prop'
    | 'cart'
    | 'cow'
    | 'tree'
    | 'grass'
    | 'rock'
    | 'crystal'
    | 'gate'
    | 'npc';
  isHero?: boolean;
  flattenStatic?: boolean;
  stripSkeleton?: boolean;
  keepAnimation?: boolean;
}

export const GLB_ASSETS: GlbAssetSpec[] = [
  {
    key: 'hero',
    label: 'Aryaveer (Mixamo Rig)',
    url: 'https://res.cloudinary.com/qv3ejner/image/upload/v1796663952/anime_student_character_3d_model_Clone1.glb',
    category: 'hero',
    isHero: true,
    flattenStatic: false,
    keepAnimation: false,
  },
  {
    key: 'house_abandoned',
    label: 'Abandoned Village House',
    url: 'https://res.cloudinary.com/qv3ejner/image/upload/v1796657928/abandoned_house-reduced.glb',
    category: 'house',
    flattenStatic: true,
  },
  {
    key: 'house_tripo',
    label: 'Heritage Courtyard Villa',
    url: 'https://res.cloudinary.com/qv3ejner/image/upload/v1796674813/Tripo_Demo_Model-reduced.glb',
    category: 'house',
    flattenStatic: true,
  },
  {
    key: 'house_minka',
    label: 'Japanese Minka House',
    url: 'https://res.cloudinary.com/qv3ejner/image/upload/v1796660056/japanese_house_minka-reduced.glb',
    category: 'house',
    flattenStatic: true,
  },
  {
    key: 'house_modern',
    label: 'Modern Village House',
    url: 'https://res.cloudinary.com/qv3ejner/image/upload/v1796660138/modern_house-reduced.glb',
    category: 'house',
    flattenStatic: true,
  },
  {
    key: 'house_old',
    label: 'Old Heritage House',
    url: 'https://res.cloudinary.com/qv3ejner/image/upload/v1796660221/old_house.glb',
    category: 'house',
    flattenStatic: true,
  },
  {
    key: 'village_gate',
    label: 'Ancient Stone Arch Gate',
    url: 'https://res.cloudinary.com/qv3ejner/image/upload/v1796674763/Tripo_Demo_Model_1.glb',
    category: 'gate',
    flattenStatic: true,
  },
  {
    key: 'rock_wall',
    label: 'Fragmented Rock Boundary Wall',
    url: 'https://res.cloudinary.com/qv3ejner/image/upload/v1796663141/rock_wall_retopo-reduced.glb',
    category: 'wall',
    flattenStatic: true,
  },
  {
    key: 'symbol_stone',
    label: 'Pictish Symbol Stone',
    url: 'https://res.cloudinary.com/qv3ejner/image/upload/v1796660186/broomend_of_crichie_pictish_symbol_stone-reduced-reduced.glb',
    category: 'prop',
    flattenStatic: true,
  },
  {
    key: 'rock_pile',
    label: 'Natural Village Rock Pile',
    url: 'https://res.cloudinary.com/qv3ejner/image/upload/v1796674319/rock_pile_3d_model.glb',
    category: 'rock',
    flattenStatic: true,
  },
  {
    key: 'pink_crystal',
    label: 'Sacred Pink Crystal Cluster',
    url: 'https://res.cloudinary.com/qv3ejner/image/upload/v1796674358/pink_crystal_cluster_3d_model_Clone1.glb',
    category: 'crystal',
    flattenStatic: true,
    stripSkeleton: true,
  },
  {
    key: 'wooden_cart',
    label: 'Medieval Wooden Cart',
    url: 'https://res.cloudinary.com/qv3ejner/image/upload/v1796661091/medieval_wooden_cart-reduced.glb',
    category: 'cart',
    flattenStatic: true,
  },
  {
    key: 'hand_cart',
    label: 'Animated Hand Cart',
    url: 'https://res.cloudinary.com/qv3ejner/image/upload/v1796661465/hand_cart-reduced.glb',
    category: 'cart',
    keepAnimation: true,
  },
  {
    key: 'cow',
    label: 'Village Cow',
    url: 'https://res.cloudinary.com/qv3ejner/image/upload/v1796661513/cow-reduced.glb',
    category: 'cow',
    keepAnimation: true,
  },
  {
    key: 'npc_knight',
    label: 'Maharaj Rudrasen (Medieval Knight)',
    url: 'https://res.cloudinary.com/qv3ejner/image/upload/v1796674291/medieval_knight_3d_model_Clone1.glb',
    category: 'npc',
    flattenStatic: false,
    keepAnimation: false,
  },
  {
    key: 'tree_aspen',
    label: 'Aspen Wind Tree',
    url: 'https://res.cloudinary.com/qv3ejner/image/upload/v1796663105/tree_aspen-reduced.glb',
    category: 'tree',
    flattenStatic: true,
  },
  {
    key: 'tree_emerald',
    label: 'Lush Emerald Village Tree',
    url: 'https://res.cloudinary.com/qv3ejner/image/upload/v1796674232/tree_3d_model-reduced.glb',
    category: 'tree',
    flattenStatic: true,
  },
  {
    key: 'tree_ancient',
    label: 'Ancient Sacred Canopy Tree',
    url: 'https://res.cloudinary.com/qv3ejner/image/upload/v1796674254/ancient_tree_3d_model-reduced.glb',
    category: 'tree',
    flattenStatic: true,
  },
  {
    key: 'tree_pink',
    label: 'Pink Leaves Wind Tree',
    url: 'https://res.cloudinary.com/qv3ejner/image/upload/v1796663171/laying_under_a_tree_with_pink_leaves_and_wind.glb',
    category: 'tree',
    flattenStatic: true,
    stripSkeleton: true,
  },
  {
    key: 'yard_grass',
    label: 'Animated Yard Grass',
    url: 'https://res.cloudinary.com/qv3ejner/image/upload/v1796663171/yard_grass-reduced.glb',
    category: 'grass',
    flattenStatic: true,
  },
];

export const STUDY_SLIDES: StudySlide[] = [
  {
    id: 1,
    missionId: 1,
    shortLabel: 'Slide 01',
    title: 'Introduction & Chemical Identity',
    topicRange: 'Topics 01–02',
    imagePath: '/assets/aistudio/file_00000000f3dc821198f08ccf95e91f9f_8d0b2051.png',
    keyTakeaway:
      'Ammonium Carbonicum (Ammon Carb) is a chemical inorganic homeopathic remedy prepared from Ammonium Carbonate with formula (NH₄)₂CO₃.',
    topics: [
      {
        topicNumber: 'Topic 01',
        title: 'Introduction',
        sections: [
          {
            heading: 'What is Ammon Carb?',
            body: 'Ammonium Carbonicum, commonly known as Ammon Carb, is a homeopathic remedy prepared from ammonium carbonate.',
          },
          {
            heading: 'Place in Materia Medica',
            body: 'It is an important remedy, known for its great variety of symptoms, especially in chronic cases.',
          },
          {
            heading: 'Overview',
            body: 'A chemical remedy, often acting on the respiratory, digestive and nervous systems.',
          },
        ],
      },
      {
        topicNumber: 'Topic 02',
        title: 'Chemical Identity',
        sections: [
          { heading: 'Chemical Name', body: 'Ammonium Carbonate.' },
          { heading: 'Formula', body: '(NH₄)₂CO₃' },
          {
            heading: 'Chemical Identity',
            body: 'It is a salt of ammonia and carbonic acid formed by Ammonium (NH₄⁺) and Carbonate (CO₃²⁻) ions.',
          },
          {
            heading: 'Chemical Classification',
            body: 'Inorganic compound (chemical remedy, not plant-based).',
          },
        ],
      },
    ],
    mcqs: [
      {
        id: 's1_q1',
        question: 'What is the chemical name of Ammonium Carbonicum (Ammon Carb)?',
        options: ['Ammonium Chloride', 'Ammonium Carbonate', 'Sodium Carbonate', 'Calcium Carbonate'],
        correctIndex: 1,
        explanation: 'Ammonium Carbonicum (Ammon Carb) is prepared from Ammonium Carbonate.',
      },
      {
        id: 's1_q2',
        question: 'What is the correct chemical formula of Ammonium Carbonate?',
        options: ['NH₄Cl', '(NH₄)₂CO₃', 'Na₂CO₃', 'NH₃CO₂'],
        correctIndex: 1,
        explanation: 'Ammonium Carbonate has the formula (NH₄)₂CO₃ (2 Ammonium ions + 1 Carbonate ion).',
      },
      {
        id: 's1_q3',
        question: 'How is Ammon Carb classified chemically in Materia Medica?',
        options: ['Plant-based alkaloid', 'Animal nosode', 'Inorganic chemical compound', 'Mineral metal'],
        correctIndex: 2,
        explanation: 'Ammon Carb is an inorganic compound (a chemical remedy, not a plant-based one).',
      },
      {
        id: 's1_q4',
        question: 'Which three major body systems does Ammon Carb primarily act upon?',
        options: [
          'Respiratory, digestive, and nervous systems',
          'Skeletal, visual, and auditory systems',
          'Only the integumentary system',
          'Only the endocrine glands',
        ],
        correctIndex: 0,
        explanation: 'Ammon Carb acts deeply on the respiratory, digestive, and nervous systems.',
      },
      {
        id: 's1_q5',
        question: 'Ammonium Carbonate is chemically a salt of which two substances?',
        options: [
          'Ammonia and hydrochloric acid',
          'Ammonia and carbonic acid',
          'Sodium and nitric acid',
          'Potassium and sulphuric acid',
        ],
        correctIndex: 1,
        explanation: 'It is a volatile salt formed by ammonia and carbonic acid.',
      },
    ],
  },
  {
    id: 2,
    missionId: 2,
    shortLabel: 'Slide 02',
    title: 'Common Names, Composition & Physical Properties',
    topicRange: 'Topics 03–05',
    imagePath: '/assets/aistudio/file_00000000858882118d29cbeb6390bb69_2929a42b.png',
    keyTakeaway:
      'Known historically as Smelling Salts & Volatile Salt of Ammonia, it is a white crystalline alkaline solid of NH₄⁺ and CO₃²⁻ with a strong pungent ammonia odour.',
    topics: [
      {
        topicNumber: 'Topic 03',
        title: 'Common Names',
        sections: [
          {
            heading: 'Recognized Names',
            bullets: [
              'Ammonium Carbonate',
              'Ammonium Sesquicarbonate (historical name)',
              'Volatile Salt of Ammonia',
              'Smelling Salts (historical usage)',
            ],
          },
        ],
      },
      {
        topicNumber: 'Topic 04',
        title: 'Chemical Composition',
        sections: [
          {
            heading: 'Main Elements / Ions',
            bullets: ['Ammonium (NH₄⁺)', 'Carbonate (CO₃²⁻)'],
          },
          {
            heading: 'Related Compounds',
            bullets: ['Ammonium Bicarbonate', 'Ammonium Sesquicarbonate'],
          },
          {
            heading: 'Chemical Nature',
            body: 'A volatile salt that decomposes on heating.',
          },
        ],
      },
      {
        topicNumber: 'Topic 05',
        title: 'Physical Properties',
        sections: [
          { heading: 'Appearance', body: 'White, crystalline solid (flakes or powder).' },
          { heading: 'Odour', body: 'Strong, pungent smell of ammonia.' },
          { heading: 'Properties', body: 'Alkaline in nature, soluble in water.' },
          { heading: 'Nature', body: 'Ephemeral (evaporates easily / readily sublimates).' },
        ],
      },
    ],
    mcqs: [
      {
        id: 's2_q1',
        question: 'Which of these is a well-known historical usage name for Ammonium Carbonate?',
        options: ['Epsom Salts', 'Smelling Salts', 'Glauber’s Salt', 'Blue Vitriol'],
        correctIndex: 1,
        explanation: 'Ammonium Carbonate was historically called Smelling Salts and Volatile Salt of Ammonia.',
      },
      {
        id: 's2_q2',
        question: 'Which two main ions make up the chemical composition of Ammonium Carbonate?',
        options: [
          'Sodium (Na⁺) and Chloride (Cl⁻)',
          'Ammonium (NH₄⁺) and Carbonate (CO₃²⁻)',
          'Hydrogen (H⁺) and Nitrate (NO₃⁻)',
          'Calcium (Ca²⁺) and Sulphate (SO₄²⁻)',
        ],
        correctIndex: 1,
        explanation: 'Its composition consists of 2 Ammonium ions (NH₄⁺) and 1 Carbonate ion (CO₃²⁻).',
      },
      {
        id: 's2_q3',
        question: 'What is the physical appearance of Ammonium Carbonate?',
        options: [
          'Dark violet liquid',
          'Yellow oily resin',
          'White, crystalline solid (flakes or powder)',
          'Green metallic crystal',
        ],
        correctIndex: 2,
        explanation: 'Ammonium Carbonate appears as a white, crystalline solid in flakes or powder.',
      },
      {
        id: 's2_q4',
        question: 'Which odour and chemical property describe Ammonium Carbonate?',
        options: [
          'Sweet floral aroma and strongly acidic',
          'Strong, pungent smell of ammonia and alkaline in nature',
          'Bitter almond scent and insoluble in water',
          'Smoky scent and neutral pH',
        ],
        correctIndex: 1,
        explanation: 'It has a strong, pungent smell of ammonia, is alkaline in nature, and is soluble in water.',
      },
      {
        id: 's2_q5',
        question: 'What happens to Ammonium Carbonate because of its volatile, ephemeral nature?',
        options: [
          'It hardens into glass permanently',
          'It evaporates easily and decomposes on heating',
          'It turns into iron oxide',
          'It never changes state even at high temperatures',
        ],
        correctIndex: 1,
        explanation: 'Being an ephemeral volatile salt, it evaporates easily and decomposes when heated.',
      },
    ],
  },
  {
    id: 3,
    missionId: 3,
    shortLabel: 'Slide 03',
    title: 'Historical Background & Homeopathic Source',
    topicRange: 'Topics 06–07',
    imagePath: '/assets/aistudio/file_00000000bf888211aee6e2e41b154c98_9136dbd0.png',
    keyTakeaway:
      'Used since ancient times for fainting & shock, Ammon Carb was introduced into Homeopathy by Dr. Samuel Hahnemann and derived from Ammonia + Carbonic Acid.',
    topics: [
      {
        topicNumber: 'Topic 06',
        title: 'Historical Background',
        sections: [
          {
            heading: 'Ancient Use',
            body: 'Ammonium compounds were known since ancient times in medicine, chemistry, and perfumery.',
          },
          {
            heading: 'Medicinal History',
            body: 'Used in traditional medicine for fainting, breathlessness, and shock to stimulate vital forces.',
          },
          {
            heading: 'Homeopathy',
            body: 'Introduced by Dr. Samuel Hahnemann, and later described in detail by Clarke, Boericke, and Allen.',
          },
        ],
      },
      {
        topicNumber: 'Topic 07',
        title: 'Homeopathic Source',
        sections: [
          { heading: 'Original Substance', body: 'Ammonium Carbonate (chemical salt).' },
          {
            heading: 'Source Material',
            body: 'Derived from the reaction of ammonia (NH₃) and carbonic acid (H₂CO₃).',
          },
          {
            heading: 'Importance',
            body: 'Its chemical source explains its volatile and alkaline nature, actions, and remedy profile in Materia Medica.',
          },
        ],
      },
    ],
    mcqs: [
      {
        id: 's3_q1',
        question: 'Who first introduced Ammonium Carbonicum into Homeopathy?',
        options: ['Dr. Samuel Hahnemann', 'Dr. Edward Bach', 'Paracelsus', 'Galen'],
        correctIndex: 0,
        explanation: 'Ammon Carb was introduced into Homeopathy by Dr. Samuel Hahnemann.',
      },
      {
        id: 's3_q2',
        question: 'In traditional medicinal history, what were volatile salts of ammonia used to treat?',
        options: [
          'Broken bones and sprains',
          'Fainting, breathlessness, and shock',
          'Dental cavities',
          'Hair loss',
        ],
        correctIndex: 1,
        explanation: 'Traditional medicine used volatile ammonia salts for fainting, breathlessness, and shock.',
      },
      {
        id: 's3_q3',
        question: 'Which classical homeopathic authors described Ammon Carb after Hahnemann?',
        options: [
          'Newton, Boyle, and Hooke',
          'Clarke, Boericke, and Allen',
          'Darwin, Mendel, and Pasteur',
          'Linnaeus and Hippocrates',
        ],
        correctIndex: 1,
        explanation: 'Classical Materia Medica authors Clarke, Boericke, and Allen (along with Hering) detailed Ammon Carb.',
      },
      {
        id: 's3_q4',
        question: 'From which source material is the homeopathic remedy Ammon Carb obtained?',
        options: [
          'Fresh alpine flower petals',
          'Reaction of ammonia (NH₃) and carbonic acid (H₂CO₃)',
          'Crushed sea shells',
          'Fermented tree bark',
        ],
        correctIndex: 1,
        explanation: 'Ammonium Carbonate is a chemical salt derived from ammonia and carbonic acid.',
      },
      {
        id: 's3_q5',
        question: 'Why is knowing the chemical source of Ammon Carb important in Materia Medica?',
        options: [
          'It tells us the flower harvest season',
          'It explains its volatile, alkaline nature and remedy profile',
          'It determines the bottle label colour',
          'It proves it is a botanical tincture',
        ],
        correctIndex: 1,
        explanation: 'Its chemical source explains its volatile and alkaline properties and therapeutic actions.',
      },
    ],
  },
  {
    id: 4,
    missionId: 4,
    shortLabel: 'Slide 04',
    title: 'Preparation Terminology',
    topicRange: 'Topic 08',
    imagePath: '/assets/aistudio/file_0000000031248211843f8e717ef25078_1285da38.png',
    keyTakeaway:
      'Ammon Carb preparation uses key homeopathic terms: Mother Substance (Ammonium Carbonate), Trituration with lactose, Potentization (dilution + succussion), and Dilution.',
    topics: [
      {
        topicNumber: 'Topic 08',
        title: 'Preparation Terminology',
        sections: [
          {
            heading: 'Mother Substance',
            body: 'Ammonium Carbonate — the original chemical substance used to prepare the remedy.',
          },
          {
            heading: 'Trituration',
            body: 'The historical process of grinding/rubbing the substance with lactose to achieve fine division.',
          },
          {
            heading: 'Potentization',
            body: 'The process of giving medicinal dynamization by serial dilution and succussion (shaking).',
          },
          {
            heading: 'Dilution',
            body: 'Reducing the strength of the mother tincture by adding a solvent according to standard homeopathic method.',
          },
        ],
      },
    ],
    mcqs: [
      {
        id: 's4_q1',
        question: 'What is the "Mother Substance" in preparing Ammonium Carbonicum?',
        options: ['Lactose powder', 'Distilled water', 'Ammonium Carbonate', 'Ethanol solvent'],
        correctIndex: 2,
        explanation: 'The Mother Substance is the original chemical substance: Ammonium Carbonate.',
      },
      {
        id: 's4_q2',
        question: 'Which substance is historically used to rub and grind the remedy during Trituration?',
        options: ['Lactose', 'Sodium chloride', 'Honey', 'Olive oil'],
        correctIndex: 0,
        explanation: 'Trituration is the process of rubbing the substance with lactose to obtain fine division.',
      },
      {
        id: 's4_q3',
        question: 'What two steps define "Potentization" in homeopathic preparation?',
        options: [
          'Boiling and freezing',
          'Serial dilution and succussion (shaking)',
          'Drying and roasting',
          'Filtering and crystallizing',
        ],
        correctIndex: 1,
        explanation: 'Potentization gives medicinal dynamization through serial dilution and succussion.',
      },
      {
        id: 's4_q4',
        question: 'What does the term "Dilution" mean in homeopathic preparation terminology?',
        options: [
          'Heating crystals until they melt',
          'Reducing strength by adding a solvent according to standard method',
          'Grinding dry salt in a stone mortar',
          'Sealing a dry powder in wax',
        ],
        correctIndex: 1,
        explanation: 'Dilution reduces the strength of the preparation by adding a solvent.',
      },
      {
        id: 's4_q5',
        question: 'What is the main goal of potentizing a remedy like Ammon Carb?',
        options: [
          'To make it smell stronger',
          'To impart medicinal dynamization and effectiveness',
          'To turn it into a solid rock',
          'To increase raw chemical toxicity',
        ],
        correctIndex: 1,
        explanation: 'Potentization (dilution + succussion) develops the dynamic medicinal action of the remedy.',
      },
    ],
  },
  {
    id: 5,
    missionId: 5,
    shortLabel: 'Slide 05',
    title: 'Materia Medica, Keynotes, Modalities & Revision',
    topicRange: 'Topics 09–10',
    imagePath: '/assets/aistudio/file_00000000c1308211baccbf8ba0cc53b5_e82a4387.png',
    keyTakeaway:
      'Keynotes include dyspnoea, suffocation, weakness, chilliness & sensitivity; Worse from cold, damp, touch & uncovering; Better from warmth & covering.',
    topics: [
      {
        topicNumber: 'Topic 09',
        title: 'Materia Medica Introduction & Relationships',
        sections: [
          {
            heading: 'Classical References',
            bullets: ['Hering', 'Clarke', 'Boericke', 'Allen'],
          },
          {
            heading: 'Descriptions & Remedy Profile',
            body: 'Known for dyspnoea, suffocation, and great sensitivity. Acts deeply on respiratory, digestive, and nervous systems.',
          },
          {
            heading: 'Remedy Relationships',
            bullets: [
              'Similar Remedies: Lycopodium, Silicea, Pulsatilla',
              'Complementary: Nux Vomica',
              'Antidotes: Camphor, Menthol',
            ],
          },
        ],
      },
      {
        topicNumber: 'Topic 10',
        title: 'Important Characteristics & Modalities',
        sections: [
          {
            heading: 'Keynotes',
            bullets: [
              'Dyspnoea & Suffocation',
              'Great nervous sensitivity',
              'Alkaline and volatile nature',
              'Weakness and chilliness',
              'Gastric complaints with bloating',
            ],
          },
          {
            heading: 'Modalities — Worse',
            bullets: ['Cold', 'Damp weather', 'Touch', 'Uncovering'],
          },
          {
            heading: 'Modalities — Better',
            bullets: ['Warmth', 'Covering', 'Dry weather & gentle motion'],
          },
          {
            heading: 'Future Chapters',
            bullets: ['Mind', 'Head', 'Chest', 'Abdomen', 'And more...'],
          },
        ],
      },
    ],
    mcqs: [
      {
        id: 's5_q1',
        question: 'Which respiratory symptoms are classic keynotes of Ammonium Carbonicum?',
        options: [
          'Dyspnoea and suffocation',
          'Loss of colour vision',
          'Ear ringing only',
          'Increased appetite',
        ],
        correctIndex: 0,
        explanation: 'Classical Materia Medica highlights dyspnoea, suffocation, and great nervous sensitivity.',
      },
      {
        id: 's5_q2',
        question: 'Which conditions make Ammon Carb symptoms WORSE (Aggravation Modalities)?',
        options: [
          'Warmth and covering',
          'Cold, damp, touch, and uncovering',
          'Dry sunny weather',
          'Warm tea and rest',
        ],
        correctIndex: 1,
        explanation: 'Ammon Carb is aggravated (worse) by cold, damp, touch, and uncovering.',
      },
      {
        id: 's5_q3',
        question: 'What makes Ammonium Carbonicum symptoms BETTER (Amelioration Modalities)?',
        options: ['Cold bathing', 'Uncovering in damp air', 'Warmth and covering', 'Firm touch'],
        correctIndex: 2,
        explanation: 'Ammon Carb patients feel better from warmth and covering.',
      },
      {
        id: 's5_q4',
        question: 'Which remedy is listed as Complementary to Ammon Carb?',
        options: ['Nux Vomica', 'Arnica', 'Calendula', 'Thuja'],
        correctIndex: 0,
        explanation: 'Nux Vomica is complementary to Ammonium Carbonicum.',
      },
      {
        id: 's5_q5',
        question: 'Which substances serve as Antidotes to Ammonium Carbonicum?',
        options: ['Salt and sugar', 'Camphor and Menthol', 'Iron and zinc', 'Sulphur and chalk'],
        correctIndex: 1,
        explanation: 'Camphor and Menthol are classical antidotes to Ammon Carb.',
      },
    ],
  },
];

export const INITIAL_MISSION_TASKS: MissionTask[] = [
  {
    id: 1,
    title: 'Explore Mandapa Square (Unlock Slide 01)',
    description:
      'Walk to Central Mandapa Square to unlock Topics 01–02 (Introduction & Chemical Identity) and earn +50 Coins.',
    xp: 40,
    coins: 50,
    unlocksSlideId: 1,
    quizSlideId: null,
    completed: false,
  },
  {
    id: 2,
    title: 'Locate Rishi Ashram + Quiz 01 (Slide 02)',
    description:
      'Reach Rishi Vedant’s Ashram (-28, -14) and solve 5 MCQs on Topics 01–02 to unlock Slide 02 (Topics 03–05) & +75 Coins.',
    xp: 50,
    coins: 75,
    unlocksSlideId: 2,
    quizSlideId: 1,
    completed: false,
  },
  {
    id: 3,
    title: 'Speak with Rishi Vedant + Quiz 02 (Slide 03)',
    description:
      'Converse with Rishi Vedant and pass 5 MCQs on Topics 03–05 to unlock Slide 03 (Topics 06–07) & +100 Coins.',
    xp: 60,
    coins: 100,
    unlocksSlideId: 3,
    quizSlideId: 2,
    completed: false,
  },
  {
    id: 4,
    title: 'Collect Knowledge Scroll + Quiz 03 (Slide 04)',
    description:
      'Visit the Knowledge House crystal case and pass 5 MCQs on Topics 06–07 to unlock Slide 04 (Topic 08) & +125 Coins.',
    xp: 100,
    coins: 125,
    unlocksSlideId: 4,
    quizSlideId: 3,
    completed: false,
  },
  {
    id: 5,
    title: 'Ring Temple Bell + Quiz 04 (Slide 05)',
    description:
      'Sound the Ancient Temple Bell and pass 5 MCQs on Topic 08 to unlock Slide 05 (Topics 09–10) & +150 Coins!',
    xp: 100,
    coins: 150,
    unlocksSlideId: 5,
    quizSlideId: 4,
    completed: false,
  },
];

export const LANDMARKS: LandmarkDef[] = [
  {
    id: 'south_gate',
    name: 'Main Village Gate',
    subtitle: 'Southern Entrance',
    x: 0,
    z: 58,
    radius: 7,
    color: '#E6B84D',
  },
  {
    id: 'square',
    name: 'Mandapa Square',
    subtitle: 'Mission 01 · Slide 01',
    x: 0,
    z: 0,
    radius: 10,
    color: '#60A5FA',
  },
  {
    id: 'ashram',
    name: 'Rishi Vedant Ashram',
    subtitle: 'Missions 02 & 03 · Slides 02–03',
    x: -28,
    z: -14,
    radius: 9,
    color: '#F59E0B',
  },
  {
    id: 'market',
    name: 'Village Market',
    subtitle: 'Apothecary & Carts',
    x: 30,
    z: 8,
    radius: 9,
    color: '#34D399',
  },
  {
    id: 'knowledge_house',
    name: 'Knowledge House',
    subtitle: 'Mission 04 · Slide 04',
    x: 24,
    z: -24,
    radius: 7.5,
    color: '#A78BFA',
  },
  {
    id: 'temple',
    name: 'Ancient Temple & Kund',
    subtitle: 'Mission 05 · Slide 05',
    x: 0,
    z: -44,
    radius: 9,
    color: '#FBBF24',
  },
  {
    id: 'south_plaza',
    name: 'South Courtyard Plaza',
    subtitle: 'Heritage Residential Quarter',
    x: 0,
    z: 78,
    radius: 10,
    color: '#F59E0B',
  },
  {
    id: 'west_pavilion',
    name: 'West Sakura Pavilion',
    subtitle: 'Botanical Orchid Grove',
    x: -86,
    z: 0,
    radius: 10,
    color: '#F472B6',
  },
  {
    id: 'east_farmstead',
    name: 'East Artisan Bazaar',
    subtitle: 'Farmstead & Pasture Quarter',
    x: 86,
    z: 0,
    radius: 11,
    color: '#2DD4BF',
  },
  {
    id: 'east_pond',
    name: 'Sanctuary Mirror Pond',
    subtitle: 'Northern Grove Basin',
    x: 28,
    z: -82,
    radius: 9,
    color: '#38BDF8',
  },
  {
    id: 'north_gate',
    name: 'Zone 02 Forest Gate',
    subtitle: 'Next Chapter Exit',
    x: 0,
    z: -124,
    radius: 7,
    color: '#F87171',
  },
];

export const NPCS: NpcDef[] = [
  {
    id: 'rishi_vedant',
    name: 'Rishi Vedant',
    title: 'Master of Homeopathic Materia Medica',
    position: [-23, 0, -10],
    rotationY: 0.78,
    robeColor: 0xd97706,
    accentColor: 0xfde68a,
    skinColor: 0xd8a47f,
    hasBeard: true,
    hasStaff: true,
    dialogues: [
      'Welcome to Ancient Knowledge Village, Aryaveer! Today begins Chapter 01: The Mystery of Ammon Carb — Ammonium Carbonicum.',
      'Remember its chemical heart: (NH₄)₂CO₃, an inorganic volatile salt of ammonia and carbonic acid acting deeply on respiratory, digestive, and nervous systems.',
      'Each trial in this village unlocks a new illustrated study slide after you prove mastery of the previous lesson through a 5-question MCQ challenge.',
      'Complete all 5 trials to gather Gold Coins, master all 10 Topics of Ammon Carb, and unseal the northern gate!',
    ],
  },
  {
    id: 'maharaj_rudrasen',
    name: 'Maharaj Rudrasen',
    title: 'Royal Guardian of the Ancient Village',
    position: [-10, 0, 20],
    rotationY: 0.55,
    robeColor: 0x881337,
    accentColor: 0xe6b84d,
    skinColor: 0xd29c76,
    hasCrown: true,
    dialogues: [
      'Hail, scholar Aryaveer! Step forth into Mandapa Square ahead to claim your first Ammonium Carbonicum study scroll and 50 Gold Coins.',
      'True scholars test what they learn—every mission ahead asks 5 questions from your previous slide before granting the next chapter and fresh Gold Coins.',
      'Prove your mastery of Dr. Hahnemann’s Ammon Carb teachings, and the Northern Archway shall open before you!',
    ],
  },
  {
    id: 'chandrapal',
    name: 'Chandrapal',
    title: 'Village Apothecary & Alchemist',
    position: [24, 0, 8],
    rotationY: -1.35,
    robeColor: 0x0f766e,
    accentColor: 0xf59e0b,
    skinColor: 0xcf966e,
    dialogues: [
      'Greetings, Aryaveer! In olden times, travelers carried Ammonium Carbonate in glass phials as Smelling Salts for fainting and breathlessness.',
      'Handle it with wisdom: it is a white crystalline solid with a strong, pungent ammonia scent—alkaline, water-soluble, and so volatile it evaporates easily!',
      'Visit the Knowledge House northeast of the square to study Trituration, Potentization, and Dilution.',
    ],
  },
  {
    id: 'village_guard',
    name: 'Sentinel Veerabhadra',
    title: 'Guardian of the Northern Archway',
    position: [4, 0, -119],
    rotationY: -0.25,
    robeColor: 0x334155,
    accentColor: 0xe6b84d,
    skinColor: 0xc9926d,
    hasStaff: true,
    dialogues: [
      'Halt, scholar! Beyond this stone archway await the future chapters of Ammonium Carbonicum: Mind, Head, Chest, and Abdomen.',
      'Unlock all 5 study slides and complete all 5 village missions first to unseal the royal barrier.',
    ],
  },
];

export const SAVE_STORAGE_KEY = 'mindverse_ammon_carb_v2';

export function getDefaultSave(quality: GraphicsQuality = 'medium'): SaveData {
  return {
    xp: 0,
    level: 1,
    hp: 100,
    coins: 0,
    completedTaskIds: [],
    unlockedSlideIds: [],
    pendingQuizTaskId: null,
    masteryQuizPassed: false,
    bonusAwarded: false,
    scrollCollected: false,
    bellRung: false,
    quality,
    playerPos: [0, 0.2, 50],
    playerYaw: Math.PI,
  };
}

export function loadSaveData(): SaveData {
  try {
    const raw = localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return getDefaultSave();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      ...getDefaultSave(parsed.quality ?? 'medium'),
      ...parsed,
      coins: typeof parsed.coins === 'number' ? parsed.coins : 0,
      completedTaskIds: Array.isArray(parsed.completedTaskIds) ? parsed.completedTaskIds : [],
      unlockedSlideIds: Array.isArray(parsed.unlockedSlideIds) ? parsed.unlockedSlideIds : [],
      pendingQuizTaskId: typeof parsed.pendingQuizTaskId === 'number' ? parsed.pendingQuizTaskId : null,
      masteryQuizPassed: Boolean(parsed.masteryQuizPassed),
      playerPos:
        Array.isArray(parsed.playerPos) && parsed.playerPos.length === 3
          ? (parsed.playerPos as [number, number, number])
          : [0, 0.2, 50],
    };
  } catch {
    return getDefaultSave();
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function clearSaveData(): void {
  try {
    localStorage.removeItem(SAVE_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function computeLevelFromXp(xp: number): { level: number; currentXp: number; nextLevelXp: number } {
  let level = 1;
  let remaining = xp;
  let threshold = 100;
  while (remaining >= threshold) {
    remaining -= threshold;
    level += 1;
    threshold = 100 + (level - 1) * 60;
  }
  return { level, currentXp: remaining, nextLevelXp: threshold };
}

export function buildInventoryFromSave(
  coins: number,
  unlockedSlideIds: number[],
  scrollCollected: boolean,
  bellRung: boolean
): InventoryItem[] {
  const items: InventoryItem[] = [
    {
      id: 'gold_coins',
      name: 'MindVerse Gold Coins',
      category: 'Currency',
      quantity: coins,
      description: 'Earned by completing Chapter 01 missions and answering Materia Medica MCQs accurately.',
    },
    {
      id: 'scholar_satchel',
      name: 'Aryaveer’s Materia Medica Satchel',
      category: 'Relic',
      quantity: 1,
      description: 'Field case storing unlocked Ammonium Carbonicum study cards and classical notes.',
    },
  ];
  if (unlockedSlideIds.length > 0) {
    items.push({
      id: 'ammon_carb_slides',
      name: `Ammon Carb Study Scrolls (${unlockedSlideIds.length}/5)`,
      category: 'Scroll',
      quantity: unlockedSlideIds.length,
      description: 'Illustrated Materia Medica revision cards covering Topics 01–10 of Ammonium Carbonicum.',
    });
  }
  if (scrollCollected) {
    items.push({
      id: 'ammon_carb_phial',
      name: 'Ammonium Carbonate (NH₄)₂CO₃ Phial',
      category: 'Remedy',
      quantity: 1,
      description: 'Sealed glass apothecary phial of white crystalline volatile salt studied in Topic 08.',
    });
  }
  if (bellRung) {
    items.push({
      id: 'temple_resonance',
      name: 'Sacred Kund Mastery Seal',
      category: 'Relic',
      quantity: 1,
      description: 'Harmonic badge earned by ringing the Ancient Temple Bell and completing Chapter 01.',
    });
  }
  return items;
}
