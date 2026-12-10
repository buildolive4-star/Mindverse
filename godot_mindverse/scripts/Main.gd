extends Node

## Entry scene controller:
## Displays the MindVerse cinematic Splash Menu (with user's artwork, Low/Balanced/Ultra
## graphics preset selector, Continue/New Adventure buttons) and smooth loading screen
## before launching the 3D Ancient Knowledge Village.

var _splash_layer: CanvasLayer
var _loading_panel: PanelContainer
var _loading_bar: ProgressBar
var _loading_label: Label
var _preset_buttons: Dictionary = {}


func _ready() -> void:
	_build_splash_ui()


func _build_splash_ui() -> void:
	_splash_layer = CanvasLayer.new()
	add_child(_splash_layer)

	var root := Control.new()
	root.set_anchors_preset(Control.PRESET_FULL_RECT)
	_splash_layer.add_child(root)

	# Deep royal midnight background
	var bg := ColorRect.new()
	bg.set_anchors_preset(Control.PRESET_FULL_RECT)
	bg.color = Color(0.03, 0.05, 0.12, 1.0)
	root.add_child(bg)

	# Fullscreen MindVerse Splash Artwork (bundled offline from user's artwork)
	if ResourceLoader.exists("res://assets/images/splash_art.png"):
		var tex := load("res://assets/images/splash_art.png") as Texture2D
		if tex:
			var art := TextureRect.new()
			art.set_anchors_preset(Control.PRESET_FULL_RECT)
			art.texture = tex
			art.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
			art.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
			art.modulate = Color(1, 1, 1, 0.42)
			root.add_child(art)

	# Dark atmospheric gradient overlay for razor-sharp UI readability
	var shade := ColorRect.new()
	shade.set_anchors_preset(Control.PRESET_FULL_RECT)
	shade.color = Color(0.02, 0.04, 0.11, 0.62)
	root.add_child(shade)

	var center := CenterContainer.new()
	center.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.add_child(center)

	var card := PanelContainer.new()
	card.custom_minimum_size = Vector2(640, 0)
	var card_style := StyleBoxFlat.new()
	card_style.bg_color = Color(0.05, 0.08, 0.18, 0.88)
	card_style.border_color = Color(0.90, 0.72, 0.30, 0.85)
	card_style.set_border_width_all(2)
	card_style.set_corner_radius_all(22)
	card_style.set_content_margin_all(26)
	card.add_theme_stylebox_override("panel", card_style)
	center.add_child(card)

	var vbox := VBoxContainer.new()
	vbox.add_theme_constant_override("separation", 12)
	vbox.alignment = BoxContainer.ALIGNMENT_CENTER
	card.add_child(vbox)

	# Gold-framed MindVerse Logo Emblem
	var logo_path := "res://assets/images/splash_art.png" if ResourceLoader.exists("res://assets/images/splash_art.png") else "res://icon.png"
	if ResourceLoader.exists(logo_path):
		var logo_tex := load(logo_path) as Texture2D
		if logo_tex:
			var logo_center := CenterContainer.new()
			var logo_frame := PanelContainer.new()
			var lf_style := StyleBoxFlat.new()
			lf_style.bg_color = Color(0.03, 0.05, 0.12, 1.0)
			lf_style.border_color = Color(0.96, 0.78, 0.32, 0.95)
			lf_style.set_border_width_all(3)
			lf_style.set_corner_radius_all(20)
			lf_style.set_content_margin_all(4)
			logo_frame.add_theme_stylebox_override("panel", lf_style)
			var logo_rect := TextureRect.new()
			logo_rect.texture = logo_tex
			logo_rect.custom_minimum_size = Vector2(124, 124)
			logo_rect.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
			logo_rect.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
			logo_frame.add_child(logo_rect)
			logo_center.add_child(logo_frame)
			vbox.add_child(logo_center)

	var subtitle_top := Label.new()
	subtitle_top.text = "HOMEOPATHIC MATERIA MEDICA  •  GODOT 4 NATIVE 3D RPG"
	subtitle_top.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	subtitle_top.add_theme_font_size_override("font_size", 14)
	subtitle_top.add_theme_color_override("font_color", Color(0.95, 0.82, 0.46))
	vbox.add_child(subtitle_top)

	var title := Label.new()
	title.text = "MINDVERSE"
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	title.add_theme_font_size_override("font_size", 48)
	title.add_theme_color_override("font_color", Color(0.99, 0.87, 0.45))
	vbox.add_child(title)

	var badge := Label.new()
	badge.text = "Level 01 • Ammonium Carbonicum  |  Zone 01: Ancient Knowledge Village"
	badge.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	badge.add_theme_font_size_override("font_size", 17)
	badge.add_theme_color_override("font_color", Color(0.84, 0.92, 1.0))
	vbox.add_child(badge)

	# Graphics Preset Selector (Low / Balanced / Ultra)
	var preset_hdr := Label.new()
	preset_hdr.text = "VISUAL PRESET  (Native Mobile Engine)"
	preset_hdr.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	preset_hdr.add_theme_font_size_override("font_size", 13)
	preset_hdr.add_theme_color_override("font_color", Color(0.75, 0.82, 0.92))
	vbox.add_child(preset_hdr)

	var preset_row := HBoxContainer.new()
	preset_row.alignment = BoxContainer.ALIGNMENT_CENTER
	preset_row.add_theme_constant_override("separation", 12)
	vbox.add_child(preset_row)

	var presets := [
		{"key": "low", "label": "Low\n60 FPS Battery"},
		{"key": "medium", "label": "Balanced HD\n60 FPS + Grass"},
		{"key": "high", "label": "Ultra Cinema\nFull HD + MSAA"},
	]
	for p in presets:
		var btn := Button.new()
		btn.text = p["label"]
		btn.custom_minimum_size = Vector2(170, 62)
		btn.add_theme_font_size_override("font_size", 15)
		btn.pressed.connect(_on_select_preset.bind(p["key"]))
		preset_row.add_child(btn)
		_preset_buttons[p["key"]] = btn
	_refresh_preset_buttons()

	# Primary Play / Continue Button
	var play_btn := Button.new()
	play_btn.text = "▶  CONTINUE ADVENTURE" if GameState.has_saved_progress() else "▶  ENTER ANCIENT VILLAGE"
	play_btn.custom_minimum_size = Vector2(460, 66)
	play_btn.add_theme_font_size_override("font_size", 22)
	var play_style := StyleBoxFlat.new()
	play_style.bg_color = Color(0.92, 0.67, 0.14, 1.0)
	play_style.border_color = Color(1.0, 0.94, 0.66, 1.0)
	play_style.set_border_width_all(2)
	play_style.set_corner_radius_all(32)
	play_btn.add_theme_stylebox_override("normal", play_style)
	var play_hover := play_style.duplicate() as StyleBoxFlat
	play_hover.bg_color = Color(0.98, 0.76, 0.22, 1.0)
	play_btn.add_theme_stylebox_override("hover", play_hover)
	play_btn.add_theme_stylebox_override("pressed", play_hover)
	play_btn.add_theme_color_override("font_color", Color(0.08, 0.05, 0.01))
	play_btn.add_theme_color_override("font_hover_color", Color(0.05, 0.03, 0.0))
	play_btn.pressed.connect(_start_adventure.bind(false))
	var btn_center := CenterContainer.new()
	btn_center.add_child(play_btn)
	vbox.add_child(btn_center)

	if GameState.has_saved_progress():
		var info := Label.new()
		info.text = "Saved progress ready: %d/5 Missions • %d Gold Coins" % [GameState.completed_task_ids.size(), GameState.coins]
		info.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		info.add_theme_font_size_override("font_size", 14)
		info.add_theme_color_override("font_color", Color(0.35, 0.92, 0.56))
		vbox.add_child(info)

		var reset_btn := Button.new()
		reset_btn.text = "Start Fresh Adventure"
		reset_btn.custom_minimum_size = Vector2(220, 38)
		reset_btn.pressed.connect(_start_adventure.bind(true))
		var r_center := CenterContainer.new()
		r_center.add_child(reset_btn)
		vbox.add_child(r_center)

	var hint := Label.new()
	hint.text = "Left Joystick Move  •  Right Drag Look  •  Pinch Zoom  •  Run / Jump / Interact"
	hint.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	hint.add_theme_font_size_override("font_size", 13)
	hint.add_theme_color_override("font_color", Color(0.70, 0.76, 0.88))
	vbox.add_child(hint)

	# Loading overlay (hidden until Play is tapped)
	_loading_panel = PanelContainer.new()
	_loading_panel.visible = false
	_loading_panel.set_anchors_preset(Control.PRESET_FULL_RECT)
	var lp_style := StyleBoxFlat.new()
	lp_style.bg_color = Color(0.03, 0.05, 0.12, 0.96)
	_loading_panel.add_theme_stylebox_override("panel", lp_style)
	root.add_child(_loading_panel)

	var l_center := CenterContainer.new()
	l_center.set_anchors_preset(Control.PRESET_FULL_RECT)
	_loading_panel.add_child(l_center)

	var l_box := VBoxContainer.new()
	l_box.custom_minimum_size = Vector2(520, 0)
	l_box.add_theme_constant_override("separation", 16)
	l_center.add_child(l_box)

	var l_title := Label.new()
	l_title.text = "ENTERING ANCIENT KNOWLEDGE VILLAGE..."
	l_title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	l_title.add_theme_font_size_override("font_size", 24)
	l_title.add_theme_color_override("font_color", Color(0.98, 0.84, 0.38))
	l_box.add_child(l_title)

	_loading_bar = ProgressBar.new()
	_loading_bar.custom_minimum_size = Vector2(520, 26)
	_loading_bar.min_value = 0.0
	_loading_bar.max_value = 100.0
	_loading_bar.value = 15.0
	l_box.add_child(_loading_bar)

	_loading_label = Label.new()
	_loading_label.text = "Preparing 280m x 280m 3D Village & Materia Medica Scrolls..."
	_loading_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_loading_label.add_theme_font_size_override("font_size", 15)
	_loading_label.add_theme_color_override("font_color", Color(0.80, 0.88, 0.98))
	l_box.add_child(_loading_label)


func _on_select_preset(preset_key: String) -> void:
	GameState.play_click()
	GameState.quality = preset_key
	GameState.save_game()
	_refresh_preset_buttons()


func _refresh_preset_buttons() -> void:
	for k in _preset_buttons.keys():
		var btn := _preset_buttons[k] as Button
		var active: bool = (k == GameState.quality)
		var st := StyleBoxFlat.new()
		st.set_corner_radius_all(14)
		st.set_border_width_all(2)
		if active:
			st.bg_color = Color(0.92, 0.67, 0.14, 1.0)
			st.border_color = Color(1.0, 0.94, 0.66, 1.0)
			btn.add_theme_color_override("font_color", Color(0.08, 0.05, 0.01))
		else:
			st.bg_color = Color(0.07, 0.12, 0.25, 0.92)
			st.border_color = Color(0.32, 0.44, 0.66, 0.65)
			btn.add_theme_color_override("font_color", Color(0.86, 0.91, 0.98))
		btn.add_theme_stylebox_override("normal", st)
		btn.add_theme_stylebox_override("hover", st)
		btn.add_theme_stylebox_override("pressed", st)


func _start_adventure(reset_progress: bool) -> void:
	GameState.play_click()
	if reset_progress:
		GameState.reset_save()
	_loading_panel.visible = true
	_loading_bar.value = 35.0
	await get_tree().process_frame
	_loading_bar.value = 75.0
	_loading_label.text = "Loading 3D Village, Characters & Lanterns..."
	await get_tree().process_frame
	_loading_bar.value = 100.0
	get_tree().change_scene_to_file("res://scenes/VillageWorld.tscn")
