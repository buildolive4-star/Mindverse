extends Node

## MindVerse Autoload Singleton:
## Complete Level 01 (Ammonium Carbonicum) educational curriculum (5 Study Slides,
## 10 Topics, 25 MCQs, 5 Missions, 4 NPCs, 11 Landmarks), persistent JSON save,
## and procedural zero-dependency Web-style SFX synthesizer.

signal state_changed
signal mission_completed(task_id: int, slide_id: int, coins_awarded: int, xp_awarded: int)
signal toast_requested(message: String)

const SAVE_PATH := "user://mindverse_ammon_carb_save.json"

var xp: int = 0
var hp: int = 100
var max_hp: int = 100
var coins: int = 0
var quality: String = "medium" # "low", "medium", "high"
var muted: bool = false
var scroll_collected: bool = false
var bell_rung: bool = false
var completed_task_ids: Array[int] = []
var unlocked_slide_ids: Array[int] = []
var player_pos: Vector3 = Vector3(0.0, 0.2, 50.0)
var player_yaw: float = PI

var _sfx_player: AudioStreamPlayer
var _sfx_gen: AudioStreamGenerator
var _has_save_file: bool = false

const MISSIONS := [
	{
		"id": 1,
		"title": "Explore Mandapa Square (Unlock Slide 01)",
		"description": "Walk to Central Mandapa Square to unlock Topics 01-02 (Introduction & Chemical Identity) and earn +50 Coins.",
		"xp": 40,
		"coins": 50,
		"unlocks_slide_id": 1,
		"quiz_slide_id": 0,
	},
	{
		"id": 2,
		"title": "Locate Rishi Ashram + Quiz 01 (Slide 02)",
		"description": "Reach Rishi Vedant's Ashram (-28, -14) and solve 5 MCQs on Topics 01-02 to unlock Slide 02 (Topics 03-05) & +75 Coins.",
		"xp": 50,
		"coins": 75,
		"unlocks_slide_id": 2,
		"quiz_slide_id": 1,
	},
	{
		"id": 3,
		"title": "Speak with Rishi Vedant + Quiz 02 (Slide 03)",
		"description": "Converse with Rishi Vedant and pass 5 MCQs on Topics 03-05 to unlock Slide 03 (Topics 06-07) & +100 Coins.",
		"xp": 60,
		"coins": 100,
		"unlocks_slide_id": 3,
		"quiz_slide_id": 2,
	},
	{
		"id": 4,
		"title": "Collect Knowledge Scroll + Quiz 03 (Slide 04)",
		"description": "Visit the Knowledge House crystal case and pass 5 MCQs on Topics 06-07 to unlock Slide 04 (Topic 08) & +125 Coins.",
		"xp": 100,
		"coins": 125,
		"unlocks_slide_id": 4,
		"quiz_slide_id": 3,
	},
	{
		"id": 5,
		"title": "Ring Temple Bell + Quiz 04 (Slide 05)",
		"description": "Sound the Ancient Temple Bell and pass 5 MCQs on Topic 08 to unlock Slide 05 (Topics 09-10) & +150 Coins!",
		"xp": 100,
		"coins": 150,
		"unlocks_slide_id": 5,
		"quiz_slide_id": 4,
	},
]

const LANDMARKS := [
	{"id": "south_gate", "name": "Main Village Gate", "subtitle": "Southern Entrance", "x": 0.0, "z": 58.0, "color": Color(0.90, 0.72, 0.30)},
	{"id": "square", "name": "Mandapa Square", "subtitle": "Mission 01 - Slide 01", "x": 0.0, "z": 0.0, "color": Color(0.38, 0.65, 0.98)},
	{"id": "ashram", "name": "Rishi Vedant Ashram", "subtitle": "Missions 02 & 03", "x": -28.0, "z": -14.0, "color": Color(0.96, 0.62, 0.04)},
	{"id": "market", "name": "Village Market", "subtitle": "Apothecary & Carts", "x": 30.0, "z": 8.0, "color": Color(0.20, 0.83, 0.60)},
	{"id": "knowledge_house", "name": "Knowledge House", "subtitle": "Mission 04 - Slide 04", "x": 24.0, "z": -24.0, "color": Color(0.65, 0.55, 0.98)},
	{"id": "temple", "name": "Ancient Temple & Kund", "subtitle": "Mission 05 - Slide 05", "x": 0.0, "z": -44.0, "color": Color(0.98, 0.75, 0.14)},
	{"id": "south_plaza", "name": "South Fountain Plaza", "subtitle": "Heritage Quarter", "x": 0.0, "z": 78.0, "color": Color(0.96, 0.62, 0.04)},
	{"id": "west_pavilion", "name": "West Sakura Pavilion", "subtitle": "Botanical Grove", "x": -86.0, "z": 0.0, "color": Color(0.96, 0.45, 0.71)},
	{"id": "east_farmstead", "name": "East Artisan Bazaar", "subtitle": "Farmstead & Pasture", "x": 86.0, "z": 0.0, "color": Color(0.18, 0.83, 0.75)},
	{"id": "east_pond", "name": "Sanctuary Mirror Pond", "subtitle": "Northern Grove Basin", "x": 28.0, "z": -82.0, "color": Color(0.22, 0.74, 0.97)},
	{"id": "north_gate", "name": "Zone 02 Forest Gate", "subtitle": "Next Chapter Exit", "x": 0.0, "z": -120.0, "color": Color(0.97, 0.44, 0.44)},
]

const NPCS := [
	{
		"id": "rishi_vedant",
		"name": "Rishi Vedant",
		"title": "Master of Homeopathic Materia Medica",
		"pos": Vector3(-23.0, 0.0, -10.0),
		"rot_y": 0.78,
		"robe": Color(0.85, 0.47, 0.02),
		"accent": Color(0.99, 0.90, 0.54),
		"skin": Color(0.85, 0.64, 0.50),
		"has_beard": true,
		"has_staff": true,
		"dialogues": [
			"Welcome to Ancient Knowledge Village, Aryaveer! Today begins Chapter 01: The Mystery of Ammon Carb - Ammonium Carbonicum.",
			"Remember its chemical heart: (NH4)2CO3, an inorganic volatile salt of ammonia and carbonic acid acting deeply on respiratory, digestive, and nervous systems.",
			"Each trial in this village unlocks a new illustrated study slide after you prove mastery of the previous lesson through a 5-question MCQ challenge.",
			"Complete all 5 trials to gather Gold Coins, master all 10 Topics of Ammon Carb, and unseal the northern gate!",
		],
	},
	{
		"id": "maharaj_rudrasen",
		"name": "Maharaj Rudrasen",
		"title": "Royal Guardian of the Ancient Village",
		"pos": Vector3(-10.0, 0.0, 20.0),
		"rot_y": 0.55,
		"robe": Color(0.53, 0.07, 0.22),
		"accent": Color(0.90, 0.72, 0.30),
		"skin": Color(0.82, 0.61, 0.46),
		"has_beard": false,
		"has_staff": false,
		"dialogues": [
			"Hail, scholar Aryaveer! Step forth into Mandapa Square ahead to claim your first Ammonium Carbonicum study scroll and 50 Gold Coins.",
			"True scholars test what they learn - every mission ahead asks 5 questions from your previous slide before granting the next chapter and fresh Gold Coins.",
			"Prove your mastery of Dr. Hahnemann's Ammon Carb teachings, and the Northern Archway shall open before you!",
		],
	},
	{
		"id": "chandrapal",
		"name": "Chandrapal",
		"title": "Village Apothecary & Alchemist",
		"pos": Vector3(24.0, 0.0, 8.0),
		"rot_y": -1.35,
		"robe": Color(0.06, 0.46, 0.43),
		"accent": Color(0.96, 0.62, 0.04),
		"skin": Color(0.81, 0.59, 0.43),
		"has_beard": false,
		"has_staff": false,
		"dialogues": [
			"Greetings, Aryaveer! In olden times, travelers carried Ammonium Carbonate in glass phials as Smelling Salts for fainting and breathlessness.",
			"Handle it with wisdom: it is a white crystalline solid with a strong, pungent ammonia scent - alkaline, water-soluble, and so volatile it evaporates easily!",
			"Visit the Knowledge House northeast of the square to study Trituration, Potentization, and Dilution.",
		],
	},
	{
		"id": "village_guard",
		"name": "Sentinel Veerabhadra",
		"title": "Guardian of the Northern Archway",
		"pos": Vector3(4.0, 0.0, -119.0),
		"rot_y": -0.25,
		"robe": Color(0.20, 0.25, 0.33),
		"accent": Color(0.90, 0.72, 0.30),
		"skin": Color(0.79, 0.57, 0.43),
		"has_beard": false,
		"has_staff": true,
		"dialogues": [
			"Halt, scholar! Beyond this stone archway await the future chapters of Ammonium Carbonicum: Mind, Head, Chest, and Abdomen.",
			"Unlock all 5 study slides and complete all 5 village missions first to unseal the royal barrier.",
		],
	},
]

const STUDY_SLIDES := [
	{
		"id": 1,
		"short_label": "Slide 01",
		"title": "Introduction & Chemical Identity",
		"topic_range": "Topics 01-02",
		"image_path": "res://assets/images/slide_01.png",
		"key_takeaway": "Ammonium Carbonicum (Ammon Carb) is a chemical inorganic homeopathic remedy prepared from Ammonium Carbonate with formula (NH4)2CO3.",
		"notes": "TOPIC 01 - INTRODUCTION\n- What is Ammon Carb?: Homeopathic remedy prepared from ammonium carbonate.\n- Place in Materia Medica: Important remedy with great variety of symptoms, especially chronic cases.\n- Overview: Chemical remedy acting on respiratory, digestive, and nervous systems.\n\nTOPIC 02 - CHEMICAL IDENTITY\n- Chemical Name: Ammonium Carbonate\n- Formula: (NH4)2CO3\n- Identity: Salt of ammonia and carbonic acid (NH4+ and CO3 2- ions)\n- Classification: Inorganic compound (chemical remedy, not plant-based).",
		"mcqs": [
			{
				"question": "What is the chemical name of Ammonium Carbonicum (Ammon Carb)?",
				"options": ["Ammonium Chloride", "Ammonium Carbonate", "Sodium Carbonate", "Calcium Carbonate"],
				"correct": 1,
				"explanation": "Ammonium Carbonicum (Ammon Carb) is prepared from Ammonium Carbonate."
			},
			{
				"question": "What is the correct chemical formula of Ammonium Carbonate?",
				"options": ["NH4Cl", "(NH4)2CO3", "Na2CO3", "NH3CO2"],
				"correct": 1,
				"explanation": "Ammonium Carbonate has the formula (NH4)2CO3 (2 Ammonium ions + 1 Carbonate ion)."
			},
			{
				"question": "How is Ammon Carb classified chemically in Materia Medica?",
				"options": ["Plant-based alkaloid", "Animal nosode", "Inorganic chemical compound", "Mineral metal"],
				"correct": 2,
				"explanation": "Ammon Carb is an inorganic compound (a chemical remedy, not plant-based)."
			},
			{
				"question": "Which three major body systems does Ammon Carb primarily act upon?",
				"options": ["Respiratory, digestive, and nervous systems", "Skeletal, visual, and auditory systems", "Only the integumentary system", "Only the endocrine glands"],
				"correct": 0,
				"explanation": "Ammon Carb acts deeply on the respiratory, digestive, and nervous systems."
			},
			{
				"question": "Ammonium Carbonate is chemically a salt of which two substances?",
				"options": ["Ammonia and hydrochloric acid", "Ammonia and carbonic acid", "Sodium and nitric acid", "Potassium and sulphuric acid"],
				"correct": 1,
				"explanation": "It is a volatile salt formed by ammonia and carbonic acid."
			},
		]
	},
	{
		"id": 2,
		"short_label": "Slide 02",
		"title": "Common Names, Composition & Physical Properties",
		"topic_range": "Topics 03-05",
		"image_path": "res://assets/images/slide_02.png",
		"key_takeaway": "Known historically as Smelling Salts & Volatile Salt of Ammonia, it is a white crystalline alkaline solid of NH4+ and CO3 2- with a strong pungent ammonia odour.",
		"notes": "TOPIC 03 - COMMON NAMES\n- Ammonium Carbonate\n- Ammonium Sesquicarbonate (historical name)\n- Volatile Salt of Ammonia\n- Smelling Salts (historical usage)\n\nTOPIC 04 - CHEMICAL COMPOSITION\n- Main Ions: Ammonium (NH4+) and Carbonate (CO3 2-)\n- Related: Ammonium Bicarbonate, Ammonium Sesquicarbonate\n- Nature: Volatile salt, decomposes on heating.\n\nTOPIC 05 - PHYSICAL PROPERTIES\n- Appearance: White, crystalline solid (flakes or powder)\n- Odour: Strong, pungent smell of ammonia\n- Properties: Alkaline in nature, soluble in water\n- Nature: Ephemeral (evaporates easily).",
		"mcqs": [
			{
				"question": "Which of these is a well-known historical usage name for Ammonium Carbonate?",
				"options": ["Epsom Salts", "Smelling Salts", "Glauber's Salt", "Blue Vitriol"],
				"correct": 1,
				"explanation": "Ammonium Carbonate was historically called Smelling Salts and Volatile Salt of Ammonia."
			},
			{
				"question": "Which two main ions make up the chemical composition of Ammonium Carbonate?",
				"options": ["Sodium (Na+) and Chloride (Cl-)", "Ammonium (NH4+) and Carbonate (CO3 2-)", "Hydrogen (H+) and Nitrate (NO3-)", "Calcium (Ca2+) and Sulphate (SO4 2-)"],
				"correct": 1,
				"explanation": "Its composition consists of 2 Ammonium ions (NH4+) and 1 Carbonate ion (CO3 2-)."
			},
			{
				"question": "What is the physical appearance of Ammonium Carbonate?",
				"options": ["Dark violet liquid", "Yellow oily resin", "White, crystalline solid (flakes or powder)", "Green metallic crystal"],
				"correct": 2,
				"explanation": "Ammonium Carbonate appears as a white, crystalline solid in flakes or powder."
			},
			{
				"question": "Which odour and chemical property describe Ammonium Carbonate?",
				"options": ["Sweet floral aroma and strongly acidic", "Strong, pungent smell of ammonia and alkaline in nature", "Bitter almond scent and insoluble in water", "Smoky scent and neutral pH"],
				"correct": 1,
				"explanation": "It has a strong, pungent smell of ammonia, is alkaline in nature, and is soluble in water."
			},
			{
				"question": "What happens to Ammonium Carbonate because of its volatile, ephemeral nature?",
				"options": ["It hardens into glass permanently", "It evaporates easily and decomposes on heating", "It turns into iron oxide", "It never changes state even at high temperatures"],
				"correct": 1,
				"explanation": "Being an ephemeral volatile salt, it evaporates easily and decomposes when heated."
			},
		]
	},
	{
		"id": 3,
		"short_label": "Slide 03",
		"title": "Historical Background & Homeopathic Source",
		"topic_range": "Topics 06-07",
		"image_path": "res://assets/images/slide_03.png",
		"key_takeaway": "Used since ancient times for fainting & shock, Ammon Carb was introduced into Homeopathy by Dr. Samuel Hahnemann and derived from Ammonia + Carbonic Acid.",
		"notes": "TOPIC 06 - HISTORICAL BACKGROUND\n- Ancient Use: Ammonium compounds known since ancient times.\n- Medicinal History: Used in traditional medicine for fainting, breathlessness, and shock.\n- Homeopathy: Introduced by Dr. Samuel Hahnemann; later described by Clarke, Boericke, and Allen.\n\nTOPIC 07 - HOMEOPATHIC SOURCE\n- Original Substance: Ammonium Carbonate (chemical salt)\n- Source Material: Derived from ammonia (NH3) and carbonic acid (H2CO3)\n- Importance: Explains its volatile and alkaline nature and remedy profile.",
		"mcqs": [
			{
				"question": "Who first introduced Ammonium Carbonicum into Homeopathy?",
				"options": ["Dr. Samuel Hahnemann", "Dr. Edward Bach", "Paracelsus", "Galen"],
				"correct": 0,
				"explanation": "Ammon Carb was introduced into Homeopathy by Dr. Samuel Hahnemann."
			},
			{
				"question": "In traditional medicinal history, what were volatile salts of ammonia used to treat?",
				"options": ["Broken bones and sprains", "Fainting, breathlessness, and shock", "Dental cavities", "Hair loss"],
				"correct": 1,
				"explanation": "Traditional medicine used volatile ammonia salts for fainting, breathlessness, and shock."
			},
			{
				"question": "Which classical homeopathic authors described Ammon Carb after Hahnemann?",
				"options": ["Newton, Boyle, and Hooke", "Clarke, Boericke, and Allen", "Darwin, Mendel, and Pasteur", "Linnaeus and Hippocrates"],
				"correct": 1,
				"explanation": "Classical Materia Medica authors Clarke, Boericke, and Allen detailed Ammon Carb."
			},
			{
				"question": "From which source material is the homeopathic remedy Ammon Carb obtained?",
				"options": ["Fresh alpine flower petals", "Reaction of ammonia (NH3) and carbonic acid (H2CO3)", "Crushed sea shells", "Fermented tree bark"],
				"correct": 1,
				"explanation": "Ammonium Carbonate is a chemical salt derived from ammonia and carbonic acid."
			},
			{
				"question": "Why is knowing the chemical source of Ammon Carb important in Materia Medica?",
				"options": ["It tells us the flower harvest season", "It explains its volatile, alkaline nature and remedy profile", "It determines the bottle label colour", "It proves it is a botanical tincture"],
				"correct": 1,
				"explanation": "Its chemical source explains its volatile and alkaline properties and therapeutic actions."
			},
		]
	},
	{
		"id": 4,
		"short_label": "Slide 04",
		"title": "Preparation Terminology",
		"topic_range": "Topic 08",
		"image_path": "res://assets/images/slide_04.png",
		"key_takeaway": "Ammon Carb preparation uses key homeopathic terms: Mother Substance (Ammonium Carbonate), Trituration with lactose, Potentization (dilution + succussion), and Dilution.",
		"notes": "TOPIC 08 - PREPARATION TERMINOLOGY\n- Mother Substance: Ammonium Carbonate (original chemical substance)\n- Trituration: Grinding/rubbing with lactose for fine division (historical)\n- Potentization: Giving medicinal dynamization by serial dilution and succussion (shaking)\n- Dilution: Reducing strength by adding a solvent according to standard homeopathic method.",
		"mcqs": [
			{
				"question": "What is the 'Mother Substance' in preparing Ammonium Carbonicum?",
				"options": ["Lactose powder", "Distilled water", "Ammonium Carbonate", "Ethanol solvent"],
				"correct": 2,
				"explanation": "The Mother Substance is the original chemical substance: Ammonium Carbonate."
			},
			{
				"question": "Which substance is historically used to rub and grind the remedy during Trituration?",
				"options": ["Lactose", "Sodium chloride", "Honey", "Olive oil"],
				"correct": 0,
				"explanation": "Trituration is the process of rubbing the substance with lactose to obtain fine division."
			},
			{
				"question": "What two steps define 'Potentization' in homeopathic preparation?",
				"options": ["Boiling and freezing", "Serial dilution and succussion (shaking)", "Drying and roasting", "Filtering and crystallizing"],
				"correct": 1,
				"explanation": "Potentization gives medicinal dynamization through serial dilution and succussion."
			},
			{
				"question": "What does the term 'Dilution' mean in homeopathic preparation terminology?",
				"options": ["Heating crystals until they melt", "Reducing strength by adding a solvent according to standard method", "Grinding dry salt in a stone mortar", "Sealing a dry powder in wax"],
				"correct": 1,
				"explanation": "Dilution reduces the strength of the preparation by adding a solvent."
			},
			{
				"question": "What is the main goal of potentizing a remedy like Ammon Carb?",
				"options": ["To make it smell stronger", "To impart medicinal dynamization and effectiveness", "To turn it into a solid rock", "To increase raw chemical toxicity"],
				"correct": 1,
				"explanation": "Potentization (dilution + succussion) develops the dynamic medicinal action of the remedy."
			},
		]
	},
	{
		"id": 5,
		"short_label": "Slide 05",
		"title": "Materia Medica, Keynotes, Modalities & Revision",
		"topic_range": "Topics 09-10",
		"image_path": "res://assets/images/slide_05.png",
		"key_takeaway": "Keynotes include dyspnoea, suffocation, weakness, chilliness & sensitivity; Worse from cold, damp, touch & uncovering; Better from warmth & covering.",
		"notes": "TOPIC 09 - MATERIA MEDICA INTRODUCTION\n- Classical References: Hering, Clarke, Boericke, Allen\n- Descriptions: Dyspnoea, suffocation, and great sensitivity.\n- Relationships: Complementary = Nux Vomica; Antidotes = Camphor, Menthol; Similar = Lycopodium, Silicea, Pulsatilla.\n\nTOPIC 10 - IMPORTANT CHARACTERISTICS\n- Keynotes: Dyspnoea, suffocation, great nervous sensitivity, alkaline & volatile nature, weakness & chilliness.\n- WORSE: Cold, Damp, Touch, Uncovering.\n- BETTER: Warmth, Covering.\n- Future Chapters: Mind, Head, Chest, Abdomen, and more...",
		"mcqs": [
			{
				"question": "Which respiratory symptoms are classic keynotes of Ammonium Carbonicum?",
				"options": ["Dyspnoea and suffocation", "Loss of colour vision", "Ear ringing only", "Increased appetite"],
				"correct": 0,
				"explanation": "Classical Materia Medica highlights dyspnoea, suffocation, and great nervous sensitivity."
			},
			{
				"question": "Which conditions make Ammon Carb symptoms WORSE (Aggravation Modalities)?",
				"options": ["Warmth and covering", "Cold, damp, touch, and uncovering", "Dry sunny weather", "Warm tea and rest"],
				"correct": 1,
				"explanation": "Ammon Carb is aggravated (worse) by cold, damp, touch, and uncovering."
			},
			{
				"question": "What makes Ammonium Carbonicum symptoms BETTER (Amelioration Modalities)?",
				"options": ["Cold bathing", "Uncovering in damp air", "Warmth and covering", "Firm touch"],
				"correct": 2,
				"explanation": "Ammon Carb patients feel better from warmth and covering."
			},
			{
				"question": "Which remedy is listed as Complementary to Ammon Carb?",
				"options": ["Nux Vomica", "Arnica", "Calendula", "Thuja"],
				"correct": 0,
				"explanation": "Nux Vomica is complementary to Ammonium Carbonicum."
			},
			{
				"question": "Which substances serve as Antidotes to Ammonium Carbonicum?",
				"options": ["Salt and sugar", "Camphor and Menthol", "Iron and zinc", "Sulphur and chalk"],
				"correct": 1,
				"explanation": "Camphor and Menthol are classical antidotes to Ammon Carb."
			},
		]
	},
]


func _ready() -> void:
	_setup_audio()
	load_game()


func _setup_audio() -> void:
	_sfx_player = AudioStreamPlayer.new()
	_sfx_gen = AudioStreamGenerator.new()
	_sfx_gen.mix_rate = 22050.0
	_sfx_gen.buffer_length = 0.45
	_sfx_player.stream = _sfx_gen
	_sfx_player.volume_db = -8.0
	add_child(_sfx_player)


func play_tone(freq_start: float, freq_end: float, duration: float = 0.14, gain: float = 0.22) -> void:
	if muted or _sfx_player == null:
		return
	if not _sfx_player.playing:
		_sfx_player.play()
	var pb := _sfx_player.get_stream_playback() as AudioStreamGeneratorPlayback
	if pb == null:
		return
	var sample_rate := _sfx_gen.mix_rate
	var total_frames := mini(pb.get_frames_available(), int(sample_rate * duration))
	var phase := 0.0
	for i in range(total_frames):
		var t := float(i) / maxf(1.0, float(total_frames))
		var freq := lerpf(freq_start, freq_end, t)
		var env := sin(t * PI) * pow(1.0 - t, 0.7) * gain
		phase += TAU * freq / sample_rate
		var sample := sin(phase) * env
		pb.push_frame(Vector2(sample, sample))


func play_coin() -> void:
	play_tone(880.0, 1320.0, 0.22, 0.25)


func play_bell() -> void:
	play_tone(528.0, 520.0, 0.42, 0.28)


func play_jump() -> void:
	play_tone(220.0, 410.0, 0.12, 0.16)


func play_click() -> void:
	play_tone(640.0, 760.0, 0.07, 0.15)


func play_error() -> void:
	play_tone(240.0, 150.0, 0.18, 0.22)


func has_saved_progress() -> bool:
	return _has_save_file and (completed_task_ids.size() > 0 or coins > 0)


func is_chapter_complete() -> bool:
	return completed_task_ids.size() >= 5


func is_task_done(task_id: int) -> bool:
	return completed_task_ids.has(task_id)


func get_slide_by_id(slide_id: int) -> Dictionary:
	for s in STUDY_SLIDES:
		if int(s["id"]) == slide_id:
			return s
	return STUDY_SLIDES[0]


func get_mission_by_id(task_id: int) -> Dictionary:
	for m in MISSIONS:
		if int(m["id"]) == task_id:
			return m
	return MISSIONS[0]


func get_level_info() -> Dictionary:
	var lvl := 1
	var rem := xp
	var threshold := 100
	while rem >= threshold:
		rem -= threshold
		lvl += 1
		threshold = 100 + (lvl - 1) * 60
	return {"level": lvl, "current_xp": rem, "next_xp": threshold}


func get_active_quest_target() -> Dictionary:
	if not is_task_done(1):
		return {"name": "Mandapa Square", "pos": Vector3(0.0, 0.0, 0.0)}
	if not is_task_done(2):
		return {"name": "Rishi Ashram", "pos": Vector3(-28.0, 0.0, -14.0)}
	if not is_task_done(3):
		return {"name": "Rishi Vedant", "pos": Vector3(-23.0, 0.0, -10.0)}
	if not is_task_done(4):
		return {"name": "Knowledge Scroll", "pos": Vector3(21.0, 0.0, -20.0)}
	if not is_task_done(5):
		return {"name": "Temple Bell", "pos": Vector3(0.0, 0.0, -40.8)}
	return {"name": "Forest Gate (Open)", "pos": Vector3(0.0, 0.0, -124.0)}


func complete_mission(task_id: int) -> void:
	if is_task_done(task_id):
		return
	var m := get_mission_by_id(task_id)
	completed_task_ids.append(task_id)
	var slide_id := int(m["unlocks_slide_id"])
	if not unlocked_slide_ids.has(slide_id):
		unlocked_slide_ids.append(slide_id)
	var reward_coins := int(m["coins"])
	var reward_xp := int(m["xp"])
	coins += reward_coins
	xp += reward_xp
	if task_id == 4:
		scroll_collected = true
	if task_id == 5:
		bell_rung = true
	save_game()
	play_coin()
	mission_completed.emit(task_id, slide_id, reward_coins, reward_xp)
	state_changed.emit()


func reset_save() -> void:
	xp = 0
	hp = 100
	coins = 0
	scroll_collected = false
	bell_rung = false
	completed_task_ids.clear()
	unlocked_slide_ids.clear()
	player_pos = Vector3(0.0, 0.2, 50.0)
	player_yaw = PI
	_has_save_file = false
	if FileAccess.file_exists(SAVE_PATH):
		DirAccess.remove_absolute(SAVE_PATH)
	state_changed.emit()


func save_game() -> void:
	var data := {
		"xp": xp,
		"hp": hp,
		"coins": coins,
		"quality": quality,
		"muted": muted,
		"scroll_collected": scroll_collected,
		"bell_rung": bell_rung,
		"completed_task_ids": completed_task_ids,
		"unlocked_slide_ids": unlocked_slide_ids,
		"player_pos": [player_pos.x, player_pos.y, player_pos.z],
		"player_yaw": player_yaw,
	}
	var f := FileAccess.open(SAVE_PATH, FileAccess.WRITE)
	if f:
		f.store_string(JSON.stringify(data))
		f.close()
		_has_save_file = true


func load_game() -> void:
	if not FileAccess.file_exists(SAVE_PATH):
		_has_save_file = false
		return
	var f := FileAccess.open(SAVE_PATH, FileAccess.READ)
	if not f:
		return
	var text := f.get_as_text()
	f.close()
	var parsed = JSON.parse_string(text)
	if typeof(parsed) != TYPE_DICTIONARY:
		return
	_has_save_file = true
	xp = int(parsed.get("xp", 0))
	hp = int(parsed.get("hp", 100))
	coins = int(parsed.get("coins", 0))
	quality = str(parsed.get("quality", "medium"))
	muted = bool(parsed.get("muted", false))
	scroll_collected = bool(parsed.get("scroll_collected", false))
	bell_rung = bool(parsed.get("bell_rung", false))
	completed_task_ids.clear()
	for id_val in parsed.get("completed_task_ids", []):
		completed_task_ids.append(int(id_val))
	unlocked_slide_ids.clear()
	for s_val in parsed.get("unlocked_slide_ids", []):
		unlocked_slide_ids.append(int(s_val))
	var pos_arr = parsed.get("player_pos", [0.0, 0.2, 50.0])
	if typeof(pos_arr) == TYPE_ARRAY and pos_arr.size() == 3:
		player_pos = Vector3(float(pos_arr[0]), float(pos_arr[1]), float(pos_arr[2]))
	player_yaw = float(parsed.get("player_yaw", PI))
