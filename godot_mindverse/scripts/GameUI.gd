extends CanvasLayer

## MindVerse Mobile-First HUD & Interactive Educational RPG Modals (Godot 4.3)
## Features multi-touch floating joystick, right-thumb camera look + 2-finger pinch zoom,
## RUN/JUMP/INTERACT buttons, live Compass, Illustrated Study Slides Viewer,
## 5-Question MCQ Quiz Engine, NPC Dialogue, Interactive Village Map + Fast Travel,
## Missions Journal, and Pause/Quality Settings.

signal interact_pressed
signal fast_travel_requested(world_pos: Vector3, landmark_name: String)
signal quality_changed(preset: String)

var _player: Node = null

# HUD nodes
var _hud_root: Control
var _lbl_level: Label
var _lbl_coins: Label
var _lbl_slides: Label
var _hp_bar: ProgressBar
var _xp_bar: ProgressBar
var _lbl_compass: Label
var _btn_run: Button
var _btn_interact: Button
var _btn_mute: Button
var _toast_panel: PanelContainer
var _toast_label: Label
var _toast_timer: float = 0.0

# Virtual Joystick state
var _joy_base: Control
var _joy_ring: Panel
var _joy_knob: Panel
var _joy_touch_id: int = -1
var _joy_origin: Vector2 = Vector2.ZERO
const JOY_RADIUS := 68.0

# Right-side camera orbit + 2-finger pinch state
var _cam_touches: Dictionary = {} # touch_index -> Vector2
var _last_pinch_dist: float = 0.0

# Active Modal container
var _modal_backdrop: ColorRect
var _modal_slot: CenterContainer
var _modal_open: bool = false

# Dialogue state
var _dlg_lines: Array = []
var _dlg_index: int = 0
var _dlg_npc_name: String = ""
var _dlg_npc_title: String = ""
var _dlg_has_action: bool = false
var _dlg_action_label: String = ""
var _dlg_action_cb: Callable

# Quiz state
var _quiz_slide: Dictionary = {}
var _quiz_mission_id: int = 0
var _quiz_q_index: int = 0
var _quiz_score: int = 0
var _quiz_answered: bool = false
var _quiz_on_passed: Callable


func _ready() -> void:
	_build_hud()
	_build_modal_layer()
	GameState.state_changed.connect(_refresh_hud)
	GameState.toast_requested.connect(show_toast)
	_refresh_hud()


func bind_player(p: Node) -> void:
	_player = p


func is_modal_open() -> bool:
	return _modal_open


func _process(delta: float) -> void:
	if _toast_timer > 0.0:
		_toast_timer -= delta
		if _toast_timer <= 0.0 and _toast_panel != null:
			_toast_panel.visible = false


# ------------------------------------------------------------------------------
# MULTI-TOUCH INPUT (LEFT JOYSTICK + RIGHT CAMERA ORBIT + 2-FINGER PINCH ZOOM)
# ------------------------------------------------------------------------------

func _input(event: InputEvent) -> void:
	if _modal_open or _player == null:
		return

	var vp_size := get_viewport().get_visible_rect().size

	if event is InputEventScreenTouch:
		var st := event as InputEventScreenTouch
		if st.pressed:
			# Check if touch starts inside left-bottom joystick zone
			if st.position.x < vp_size.x * 0.42 and st.position.y > vp_size.y * 0.34 and _joy_touch_id == -1:
				_joy_touch_id = st.index
				_joy_origin = st.position
				_joy_ring.position = _joy_origin - Vector2(JOY_RADIUS, JOY_RADIUS)
				_joy_knob.position = _joy_origin - Vector2(28.0, 28.0)
				_joy_ring.modulate.a = 0.95
				_joy_knob.modulate.a = 1.0
				_player.joy_input = Vector2.ZERO
			elif st.position.x >= vp_size.x * 0.40 and st.position.y > 76.0:
				# Do not hijack touches directly on bottom-right action buttons
				if not _is_point_over_action_buttons(st.position):
					_cam_touches[st.index] = st.position
					if _cam_touches.size() == 2:
						var pts := _cam_touches.values()
						_last_pinch_dist = (pts[0] as Vector2).distance_to(pts[1] as Vector2)
		else:
			if st.index == _joy_touch_id:
				_reset_joystick()
			if _cam_touches.has(st.index):
				_cam_touches.erase(st.index)
				_last_pinch_dist = 0.0

	elif event is InputEventScreenDrag:
		var sd := event as InputEventScreenDrag
		if sd.index == _joy_touch_id:
			var diff := sd.position - _joy_origin
			if diff.length() > JOY_RADIUS:
				diff = diff.normalized() * JOY_RADIUS
			_joy_knob.position = _joy_origin + diff - Vector2(28.0, 28.0)
			_player.joy_input = diff / JOY_RADIUS
		elif _cam_touches.has(sd.index):
			_cam_touches[sd.index] = sd.position
			if _cam_touches.size() == 1:
				_player.rotate_camera(sd.relative.x * 1.15, sd.relative.y * 1.15)
			elif _cam_touches.size() == 2:
				var pts := _cam_touches.values()
				var d := (pts[0] as Vector2).distance_to(pts[1] as Vector2)
				if _last_pinch_dist > 1.0:
					var pinch_delta := (_last_pinch_dist - d) * 0.025
					_player.zoom_camera(pinch_delta)
				_last_pinch_dist = d


func _is_point_over_action_buttons(pt: Vector2) -> bool:
	var vp := get_viewport().get_visible_rect().size
	return pt.x > vp.x - 245.0 and pt.y > vp.y - 235.0


func _reset_joystick() -> void:
	_joy_touch_id = -1
	if _player != null:
		_player.joy_input = Vector2.ZERO
	var vp := get_viewport().get_visible_rect().size
	var rest := Vector2(126.0, vp.y - 126.0)
	_joy_ring.position = rest - Vector2(JOY_RADIUS, JOY_RADIUS)
	_joy_knob.position = rest - Vector2(28.0, 28.0)
	_joy_ring.modulate.a = 0.55
	_joy_knob.modulate.a = 0.72


# ------------------------------------------------------------------------------
# HUD BUILDER
# ------------------------------------------------------------------------------

func _build_hud() -> void:
	_hud_root = Control.new()
	_hud_root.set_anchors_preset(Control.PRESET_FULL_RECT)
	_hud_root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_hud_root)

	# 1. Top-Left Aryaveer Status Card
	var status_card := _make_panel(Color(0.05, 0.08, 0.14, 0.84), Color(0.92, 0.72, 0.28, 0.65), 14)
	status_card.position = Vector2(18.0, 14.0)
	status_card.custom_minimum_size = Vector2(286.0, 92.0)
	_hud_root.add_child(status_card)

	var st_vb := VBoxContainer.new()
	st_vb.add_theme_constant_override("separation", 5)
	status_card.add_child(st_vb)

	var top_line := HBoxContainer.new()
	st_vb.add_child(top_line)
	_lbl_level = _make_label("ARYAVEER  •  LVL 1", 15, Color(0.99, 0.87, 0.45), true)
	_lbl_level.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	top_line.add_child(_lbl_level)
	_lbl_coins = _make_label("0 Coins", 14, Color(1.0, 0.83, 0.25), true)
	top_line.add_child(_lbl_coins)

	_hp_bar = _make_bar(Color(0.18, 0.78, 0.45), 100.0, 100.0)
	st_vb.add_child(_hp_bar)
	_xp_bar = _make_bar(Color(0.26, 0.66, 0.98), 0.0, 100.0)
	st_vb.add_child(_xp_bar)

	_lbl_slides = _make_label("Ammon Carb Slides: 0 / 5  |  Tasks: 0 / 5", 12, Color(0.84, 0.90, 0.96))
	st_vb.add_child(_lbl_slides)

	# 2. Top-Center Active Quest Compass Pill
	var comp_panel := _make_panel(Color(0.06, 0.10, 0.17, 0.84), Color(0.94, 0.76, 0.28, 0.72), 18)
	comp_panel.set_anchors_preset(Control.PRESET_CENTER_TOP)
	comp_panel.offset_left = -195.0
	comp_panel.offset_right = 195.0
	comp_panel.offset_top = 14.0
	comp_panel.offset_bottom = 56.0
	_hud_root.add_child(comp_panel)

	_lbl_compass = _make_label("NEXT: Mandapa Square  •  50m", 14, Color(1.0, 0.93, 0.68), true)
	_lbl_compass.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_lbl_compass.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	comp_panel.add_child(_lbl_compass)

	# 3. Top-Right Utility Action Bar
	var top_bar := HBoxContainer.new()
	top_bar.set_anchors_preset(Control.PRESET_TOP_RIGHT)
	top_bar.offset_left = -396.0
	top_bar.offset_right = -16.0
	top_bar.offset_top = 14.0
	top_bar.offset_bottom = 58.0
	top_bar.add_theme_constant_override("separation", 8)
	top_bar.alignment = BoxContainer.ALIGNMENT_END
	_hud_root.add_child(top_bar)

	var btn_missions := _make_btn("Quests", Color(0.11, 0.17, 0.27, 0.88), Color(0.95, 0.82, 0.45), 14, 74, 42)
	btn_missions.pressed.connect(func(): GameState.play_click(); _open_missions_modal())
	top_bar.add_child(btn_missions)

	var btn_slides := _make_btn("Slides", Color(0.11, 0.17, 0.27, 0.88), Color(0.45, 0.86, 1.0), 14, 70, 42)
	btn_slides.pressed.connect(func(): GameState.play_click(); open_slide_viewer(maxi(1, GameState.unlocked_slide_ids.size())))
	top_bar.add_child(btn_slides)

	var btn_map := _make_btn("Map", Color(0.11, 0.17, 0.27, 0.88), Color(0.42, 0.92, 0.65), 14, 62, 42)
	btn_map.pressed.connect(func(): GameState.play_click(); _open_map_modal())
	top_bar.add_child(btn_map)

	_btn_mute = _make_btn("SFX", Color(0.11, 0.17, 0.27, 0.88), Color(0.9, 0.93, 0.98), 13, 56, 42)
	_btn_mute.pressed.connect(_on_toggle_mute)
	top_bar.add_child(_btn_mute)

	var btn_menu := _make_btn("Menu", Color(0.16, 0.19, 0.26, 0.90), Color(1.0, 1.0, 1.0), 14, 66, 42)
	btn_menu.pressed.connect(func(): GameState.play_click(); _open_pause_modal())
	top_bar.add_child(btn_menu)

	# 4. Toast Banner
	_toast_panel = _make_panel(Color(0.08, 0.15, 0.22, 0.94), Color(0.96, 0.78, 0.28, 0.92), 14)
	_toast_panel.set_anchors_preset(Control.PRESET_CENTER_TOP)
	_toast_panel.offset_left = -280.0
	_toast_panel.offset_right = 280.0
	_toast_panel.offset_top = 68.0
	_toast_panel.offset_bottom = 114.0
	_toast_panel.visible = false
	_hud_root.add_child(_toast_panel)

	_toast_label = _make_label("", 15, Color(1.0, 0.96, 0.82), true)
	_toast_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_toast_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	_toast_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_toast_panel.add_child(_toast_label)

	# 5. Bottom-Left Floating Virtual Joystick Visuals
	_joy_base = Control.new()
	_joy_base.set_anchors_preset(Control.PRESET_FULL_RECT)
	_joy_base.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_hud_root.add_child(_joy_base)

	_joy_ring = Panel.new()
	_joy_ring.custom_minimum_size = Vector2(JOY_RADIUS * 2.0, JOY_RADIUS * 2.0)
	_joy_ring.size = Vector2(JOY_RADIUS * 2.0, JOY_RADIUS * 2.0)
	_joy_ring.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var ring_sb := StyleBoxFlat.new()
	ring_sb.bg_color = Color(0.05, 0.09, 0.16, 0.35)
	ring_sb.border_color = Color(0.95, 0.80, 0.38, 0.75)
	ring_sb.set_border_width_all(3)
	ring_sb.set_corner_radius_all(int(JOY_RADIUS))
	_joy_ring.add_theme_stylebox_override("panel", ring_sb)
	_joy_base.add_child(_joy_ring)

	_joy_knob = Panel.new()
	_joy_knob.custom_minimum_size = Vector2(56.0, 56.0)
	_joy_knob.size = Vector2(56.0, 56.0)
	_joy_knob.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var knob_sb := StyleBoxFlat.new()
	knob_sb.bg_color = Color(0.96, 0.77, 0.28, 0.88)
	knob_sb.border_color = Color(1.0, 0.96, 0.82, 0.95)
	knob_sb.set_border_width_all(2)
	knob_sb.set_corner_radius_all(28)
	_joy_knob.add_theme_stylebox_override("panel", knob_sb)
	_joy_base.add_child(_joy_knob)

	call_deferred("_reset_joystick")

	# 6. Bottom-Right Touch Action Cluster (RUN / JUMP / INTERACT)
	var action_wrap := Control.new()
	action_wrap.set_anchors_preset(Control.PRESET_BOTTOM_RIGHT)
	action_wrap.offset_left = -250.0
	action_wrap.offset_top = -235.0
	action_wrap.offset_right = -14.0
	action_wrap.offset_bottom = -14.0
	action_wrap.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_hud_root.add_child(action_wrap)

	_btn_interact = _make_btn("INTERACT", Color(0.94, 0.68, 0.14, 0.96), Color(0.07, 0.05, 0.02), 15, 224, 52)
	_btn_interact.position = Vector2(6.0, 6.0)
	_btn_interact.visible = false
	_btn_interact.pressed.connect(func(): GameState.play_click(); interact_pressed.emit())
	action_wrap.add_child(_btn_interact)

	_btn_run = _make_btn("WALK", Color(0.11, 0.18, 0.28, 0.88), Color(0.92, 0.95, 1.0), 15, 86, 86)
	_btn_run.position = Vector2(22.0, 118.0)
	_btn_run.pressed.connect(_on_run_toggled)
	action_wrap.add_child(_btn_run)

	var btn_jump := _make_btn("JUMP", Color(0.15, 0.44, 0.74, 0.92), Color(1.0, 1.0, 1.0), 16, 94, 94)
	btn_jump.position = Vector2(126.0, 110.0)
	btn_jump.pressed.connect(func():
		if _player != null:
			_player.request_jump()
	)
	action_wrap.add_child(btn_jump)


func _build_modal_layer() -> void:
	_modal_backdrop = ColorRect.new()
	_modal_backdrop.set_anchors_preset(Control.PRESET_FULL_RECT)
	_modal_backdrop.color = Color(0.02, 0.04, 0.08, 0.78)
	_modal_backdrop.visible = false
	add_child(_modal_backdrop)

	_modal_slot = CenterContainer.new()
	_modal_slot.set_anchors_preset(Control.PRESET_FULL_RECT)
	_modal_backdrop.add_child(_modal_slot)


func _open_modal(content: Control) -> void:
	_clear_modal_slot()
	_modal_slot.add_child(content)
	_modal_backdrop.visible = true
	_modal_open = true
	_reset_joystick()
	_cam_touches.clear()
	if _player != null:
		_player.controls_locked = true


func close_modal() -> void:
	_clear_modal_slot()
	_modal_backdrop.visible = false
	_modal_open = false
	if _player != null:
		_player.controls_locked = false


func _clear_modal_slot() -> void:
	for c in _modal_slot.get_children():
		c.queue_free()


# ------------------------------------------------------------------------------
# PUBLIC HUD UPDATES
# ------------------------------------------------------------------------------

func _refresh_hud() -> void:
	var lv := GameState.get_level_info()
	_lbl_level.text = "ARYAVEER  •  LVL %d" % int(lv["level"])
	_lbl_coins.text = "%d Coins" % GameState.coins
	_hp_bar.value = GameState.hp
	_xp_bar.max_value = float(lv["next_xp"])
	_xp_bar.value = float(lv["current_xp"])
	_lbl_slides.text = "Ammon Carb Slides: %d / 5  |  Tasks: %d / 5" % [GameState.unlocked_slide_ids.size(), GameState.completed_task_ids.size()]
	_btn_mute.text = "MUTE" if GameState.muted else "SFX"


func set_interact_prompt(visible_flag: bool, label_text: String = "") -> void:
	if _btn_interact == null:
		return
	_btn_interact.visible = visible_flag and not _modal_open
	if visible_flag:
		_btn_interact.text = label_text


func update_compass(target_name: String, dist_meters: float, angle_diff: float) -> void:
	if _lbl_compass == null:
		return
	var arrow := "^"
	var deg := rad_to_deg(angle_diff)
	if absf(deg) < 25.0:
		arrow = "[AHEAD]"
	elif deg >= 25.0 and deg < 135.0:
		arrow = "[RIGHT ->]"
	elif deg <= -25.0 and deg > -135.0:
		arrow = "[<- LEFT]"
	else:
		arrow = "[BEHIND]"
	_lbl_compass.text = "%s  %s  •  %dm" % [arrow, target_name, int(round(dist_meters))]


func show_toast(msg: String) -> void:
	if _toast_panel == null:
		return
	_toast_label.text = msg
	_toast_panel.visible = true
	_toast_timer = 4.2


func _on_run_toggled() -> void:
	if _player == null:
		return
	_player.toggle_run()
	_btn_run.text = "RUN!" if _player.is_running else "WALK"
	var col := Color(0.92, 0.56, 0.14, 0.94) if _player.is_running else Color(0.11, 0.18, 0.28, 0.88)
	_restyle_btn(_btn_run, col)


func _on_toggle_mute() -> void:
	GameState.muted = not GameState.muted
	GameState.save_game()
	_refresh_hud()


# ------------------------------------------------------------------------------
# NPC DIALOGUE MODAL
# ------------------------------------------------------------------------------

func open_dialogue(npc_data: Dictionary, has_quiz_action: bool, action_label: String, on_action: Callable) -> void:
	_dlg_npc_name = str(npc_data["name"])
	_dlg_npc_title = str(npc_data["title"])
	_dlg_lines = npc_data["dialogues"]
	_dlg_index = 0
	_dlg_has_action = has_quiz_action
	_dlg_action_label = action_label
	_dlg_action_cb = on_action
	_render_dialogue()


func _render_dialogue() -> void:
	var card := _make_panel(Color(0.06, 0.09, 0.15, 0.97), Color(0.95, 0.77, 0.28, 0.85), 18)
	card.custom_minimum_size = Vector2(720.0, 290.0)

	var vb := VBoxContainer.new()
	vb.add_theme_constant_override("separation", 12)
	card.add_child(vb)

	var hdr := HBoxContainer.new()
	vb.add_child(hdr)
	var title_box := VBoxContainer.new()
	title_box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	hdr.add_child(title_box)
	title_box.add_child(_make_label(_dlg_npc_name, 22, Color(0.99, 0.84, 0.36), true))
	title_box.add_child(_make_label(_dlg_npc_title, 13, Color(0.65, 0.82, 0.96)))

	var page_lbl := _make_label("%d / %d" % [_dlg_index + 1, _dlg_lines.size()], 13, Color(0.75, 0.82, 0.90))
	hdr.add_child(page_lbl)

	var body := _make_label(str(_dlg_lines[_dlg_index]), 17, Color(0.95, 0.97, 1.0))
	body.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	body.size_flags_vertical = Control.SIZE_EXPAND_FILL
	vb.add_child(body)

	var row := HBoxContainer.new()
	row.alignment = BoxContainer.ALIGNMENT_END
	row.add_theme_constant_override("separation", 10)
	vb.add_child(row)

	var close_btn := _make_btn("Close", Color(0.20, 0.24, 0.32), Color(0.92, 0.95, 1.0), 15, 110, 44)
	close_btn.pressed.connect(func(): GameState.play_click(); close_modal())
	row.add_child(close_btn)

	if _dlg_index < _dlg_lines.size() - 1:
		var next_btn := _make_btn("Continue ->", Color(0.18, 0.50, 0.82), Color(1.0, 1.0, 1.0), 15, 150, 44)
		next_btn.pressed.connect(func():
			GameState.play_click()
			_dlg_index += 1
			_render_dialogue()
		)
		row.add_child(next_btn)
	elif _dlg_has_action:
		var act_btn := _make_btn(_dlg_action_label, Color(0.94, 0.68, 0.14), Color(0.06, 0.04, 0.02), 16, 210, 44)
		act_btn.pressed.connect(func():
			GameState.play_click()
			close_modal()
			if _dlg_action_cb.is_valid():
				_dlg_action_cb.call()
		)
		row.add_child(act_btn)

	_open_modal(card)


# ------------------------------------------------------------------------------
# ILLUSTRATED STUDY SLIDE VIEWER MODAL
# ------------------------------------------------------------------------------

func open_slide_viewer(initial_slide_id: int = 1) -> void:
	var target_id := clampi(initial_slide_id, 1, 5)
	_render_slide_viewer(target_id)


func _render_slide_viewer(active_id: int) -> void:
	var card := _make_panel(Color(0.05, 0.08, 0.14, 0.98), Color(0.38, 0.74, 0.98, 0.80), 18)
	card.custom_minimum_size = Vector2(940.0, 560.0)

	var vb := VBoxContainer.new()
	vb.add_theme_constant_override("separation", 10)
	card.add_child(vb)

	# Header + Close
	var hdr := HBoxContainer.new()
	vb.add_child(hdr)
	var htitle := _make_label("AMMONIUM CARBONICUM — STUDY SLIDES LIBRARY", 19, Color(0.99, 0.85, 0.36), true)
	htitle.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	hdr.add_child(htitle)
	var cbtn := _make_btn("Close", Color(0.24, 0.27, 0.35), Color(1, 1, 1), 14, 96, 38)
	cbtn.pressed.connect(func(): GameState.play_click(); close_modal())
	hdr.add_child(cbtn)

	# Slide tabs (01 .. 05)
	var tabs := HBoxContainer.new()
	tabs.add_theme_constant_override("separation", 8)
	vb.add_child(tabs)
	for s in GameState.STUDY_SLIDES:
		var sid := int(s["id"])
		var unlocked := GameState.unlocked_slide_ids.has(sid)
		var label := ("Slide 0%d" % sid) if unlocked else ("Locked 0%d" % sid)
		var bg := Color(0.92, 0.68, 0.14) if sid == active_id else (Color(0.14, 0.24, 0.38) if unlocked else Color(0.12, 0.14, 0.19))
		var fg := Color(0.06, 0.04, 0.02) if sid == active_id else (Color(0.95, 0.97, 1.0) if unlocked else Color(0.55, 0.60, 0.68))
		var tbtn := _make_btn(label, bg, fg, 14, 130, 38)
		tbtn.disabled = not unlocked
		tbtn.pressed.connect(func(): GameState.play_click(); _render_slide_viewer(sid))
		tabs.add_child(tbtn)

	var slide := GameState.get_slide_by_id(active_id)
	var is_unlocked := GameState.unlocked_slide_ids.has(active_id)

	if not is_unlocked:
		var lock_lbl := _make_label("Explore the village and complete your active mission to unlock %s!" % str(slide["short_label"]), 18, Color(0.95, 0.82, 0.55))
		lock_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		lock_lbl.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
		lock_lbl.size_flags_vertical = Control.SIZE_EXPAND_FILL
		vb.add_child(lock_lbl)
	else:
		var split := HBoxContainer.new()
		split.add_theme_constant_override("separation", 14)
		split.size_flags_vertical = Control.SIZE_EXPAND_FILL
		vb.add_child(split)

		# Left: Real Illustrated Study Slide PNG
		var img_frame := _make_panel(Color(0.02, 0.04, 0.08, 0.95), Color(0.94, 0.76, 0.30, 0.55), 12)
		img_frame.custom_minimum_size = Vector2(470.0, 390.0)
		split.add_child(img_frame)

		var img_path := str(slide["image_path"])
		if ResourceLoader.exists(img_path):
			var tex := ResourceLoader.load(img_path) as Texture2D
			if tex != null:
				var tr := TextureRect.new()
				tr.texture = tex
				tr.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
				tr.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
				tr.set_anchors_preset(Control.PRESET_FULL_RECT)
				img_frame.add_child(tr)
		else:
			var fb := _make_label("%s\n%s" % [str(slide["short_label"]), str(slide["title"])], 18, Color(0.92, 0.84, 0.58), true)
			fb.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
			fb.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
			img_frame.add_child(fb)

		# Right: Scrollable Study Notes + Key Takeaway + Practice Quiz button
		var right_vb := VBoxContainer.new()
		right_vb.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		right_vb.add_theme_constant_override("separation", 8)
		split.add_child(right_vb)

		right_vb.add_child(_make_label("%s  •  %s" % [str(slide["topic_range"]), str(slide["title"])], 17, Color(0.48, 0.86, 1.0), true))

		var scroll := ScrollContainer.new()
		scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
		right_vb.add_child(scroll)

		var notes_vb := VBoxContainer.new()
		notes_vb.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		notes_vb.add_theme_constant_override("separation", 10)
		scroll.add_child(notes_vb)

		var notes_lbl := _make_label(str(slide["notes"]), 14, Color(0.92, 0.95, 0.99))
		notes_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		notes_vb.add_child(notes_lbl)

		var key_box := _make_panel(Color(0.14, 0.12, 0.04, 0.90), Color(0.95, 0.76, 0.25, 0.75), 10)
		notes_vb.add_child(key_box)
		var key_lbl := _make_label("KEY TAKEAWAY: " + str(slide["key_takeaway"]), 13, Color(1.0, 0.92, 0.64), true)
		key_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		key_box.add_child(key_lbl)

		var prac_btn := _make_btn("Practice 5 MCQs for " + str(slide["short_label"]), Color(0.15, 0.56, 0.42), Color(1, 1, 1), 14, 240, 42)
		prac_btn.pressed.connect(func():
			GameState.play_click()
			open_quiz(active_id, 0, Callable())
		)
		right_vb.add_child(prac_btn)

	_open_modal(card)


# ------------------------------------------------------------------------------
# 5-QUESTION INTERACTIVE MCQ QUIZ ENGINE
# ------------------------------------------------------------------------------

func open_quiz(slide_id: int, mission_id: int, on_passed: Callable) -> void:
	_quiz_slide = GameState.get_slide_by_id(slide_id)
	_quiz_mission_id = mission_id
	_quiz_q_index = 0
	_quiz_score = 0
	_quiz_answered = false
	_quiz_on_passed = on_passed
	_render_quiz_question(-1)


func _render_quiz_question(selected_idx: int) -> void:
	var mcqs: Array = _quiz_slide["mcqs"]
	if _quiz_q_index >= mcqs.size():
		_render_quiz_summary(mcqs.size())
		return

	var q: Dictionary = mcqs[_quiz_q_index]
	var correct_idx := int(q["correct"])

	var card := _make_panel(Color(0.05, 0.08, 0.14, 0.98), Color(0.95, 0.76, 0.26, 0.88), 18)
	card.custom_minimum_size = Vector2(780.0, 480.0)

	var vb := VBoxContainer.new()
	vb.add_theme_constant_override("separation", 10)
	card.add_child(vb)

	var top := HBoxContainer.new()
	vb.add_child(top)
	var title_txt := "QUIZ: %s (%s)" % [str(_quiz_slide["short_label"]), str(_quiz_slide["topic_range"])]
	var tlbl := _make_label(title_txt, 17, Color(0.99, 0.85, 0.36), true)
	tlbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	top.add_child(tlbl)
	top.add_child(_make_label("Q %d / %d  •  Score: %d" % [_quiz_q_index + 1, mcqs.size(), _quiz_score], 14, Color(0.62, 0.88, 1.0), true))

	var qlbl := _make_label(str(q["question"]), 18, Color(1.0, 1.0, 1.0), true)
	qlbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	vb.add_child(qlbl)

	var opts: Array = q["options"]
	for i in range(opts.size()):
		var bg := Color(0.12, 0.18, 0.28)
		var fg := Color(0.95, 0.97, 1.0)
		if _quiz_answered:
			if i == correct_idx:
				bg = Color(0.13, 0.56, 0.34)
			elif i == selected_idx:
				bg = Color(0.68, 0.18, 0.22)
		var obtn := _make_btn("%s.  %s" % [char(65 + i), str(opts[i])], bg, fg, 15, 720, 48)
		obtn.alignment = HORIZONTAL_ALIGNMENT_LEFT
		obtn.disabled = _quiz_answered
		var opt_i := i
		obtn.pressed.connect(func():
			_quiz_answered = true
			if opt_i == correct_idx:
				_quiz_score += 1
				GameState.play_coin()
			else:
				GameState.play_error()
			_render_quiz_question(opt_i)
		)
		vb.add_child(obtn)

	if _quiz_answered:
		var exp_box := _make_panel(Color(0.08, 0.16, 0.22, 0.95), Color(0.36, 0.82, 0.72, 0.7), 10)
		vb.add_child(exp_box)
		var expl := _make_label("Explanation: " + str(q["explanation"]), 14, Color(0.88, 0.98, 0.94))
		expl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		exp_box.add_child(expl)

		var foot := HBoxContainer.new()
		foot.alignment = BoxContainer.ALIGNMENT_END
		vb.add_child(foot)
		var nbtn := _make_btn("Next Question ->" if _quiz_q_index < mcqs.size() - 1 else "View Result", Color(0.94, 0.68, 0.14), Color(0.06, 0.04, 0.02), 15, 190, 44)
		nbtn.pressed.connect(func():
			GameState.play_click()
			_quiz_q_index += 1
			_quiz_answered = false
			_render_quiz_question(-1)
		)
		foot.add_child(nbtn)
	else:
		var cancel_row := HBoxContainer.new()
		cancel_row.alignment = BoxContainer.ALIGNMENT_END
		vb.add_child(cancel_row)
		var cbtn := _make_btn("Exit Quiz", Color(0.22, 0.24, 0.30), Color(0.9, 0.92, 0.96), 14, 120, 38)
		cbtn.pressed.connect(func(): GameState.play_click(); close_modal())
		cancel_row.add_child(cbtn)

	_open_modal(card)


func _render_quiz_summary(total: int) -> void:
	var passed := _quiz_score >= 3
	var card := _make_panel(Color(0.05, 0.08, 0.14, 0.98), Color(0.24, 0.86, 0.56, 0.9) if passed else Color(0.92, 0.38, 0.32, 0.9), 18)
	card.custom_minimum_size = Vector2(560.0, 300.0)

	var vb := VBoxContainer.new()
	vb.alignment = BoxContainer.ALIGNMENT_CENTER
	vb.add_theme_constant_override("separation", 14)
	card.add_child(vb)

	var head := _make_label("QUIZ PASSED!" if passed else "KEEP PRACTICING!", 26, Color(0.40, 0.96, 0.68) if passed else Color(1.0, 0.58, 0.50), true)
	head.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	vb.add_child(head)

	var score_lbl := _make_label("You scored %d / %d (Need 3/5 to pass)" % [_quiz_score, total], 18, Color(1, 1, 1))
	score_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	vb.add_child(score_lbl)

	var row := HBoxContainer.new()
	row.alignment = BoxContainer.ALIGNMENT_CENTER
	row.add_theme_constant_override("separation", 12)
	vb.add_child(row)

	if passed:
		var claim := _make_btn("Claim Reward & Continue" if _quiz_mission_id > 0 else "Done", Color(0.94, 0.68, 0.14), Color(0.06, 0.04, 0.02), 16, 240, 48)
		claim.pressed.connect(func():
			GameState.play_coin()
			close_modal()
			if _quiz_on_passed.is_valid():
				_quiz_on_passed.call()
		)
		row.add_child(claim)
	else:
		var retry := _make_btn("Retry Quiz", Color(0.18, 0.52, 0.84), Color(1, 1, 1), 15, 150, 44)
		retry.pressed.connect(func():
			GameState.play_click()
			open_quiz(int(_quiz_slide["id"]), _quiz_mission_id, _quiz_on_passed)
		)
		row.add_child(retry)

		var review := _make_btn("Review Slide", Color(0.24, 0.28, 0.36), Color(1, 1, 1), 15, 150, 44)
		review.pressed.connect(func():
			GameState.play_click()
			open_slide_viewer(int(_quiz_slide["id"]))
		)
		row.add_child(review)

	_open_modal(card)


# ------------------------------------------------------------------------------
# INTERACTIVE 280m VILLAGE MAP + ONE-TAP FAST TRAVEL MODAL
# ------------------------------------------------------------------------------

func _open_map_modal() -> void:
	var card := _make_panel(Color(0.05, 0.09, 0.14, 0.98), Color(0.32, 0.84, 0.62, 0.85), 18)
	card.custom_minimum_size = Vector2(900.0, 540.0)

	var vb := VBoxContainer.new()
	vb.add_theme_constant_override("separation", 10)
	card.add_child(vb)

	var hdr := HBoxContainer.new()
	vb.add_child(hdr)
	var title := _make_label("ANCIENT KNOWLEDGE VILLAGE MAP (280m) — TAP TO FAST TRAVEL", 17, Color(0.55, 0.96, 0.76), true)
	title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	hdr.add_child(title)
	var cbtn := _make_btn("Close", Color(0.24, 0.28, 0.36), Color(1, 1, 1), 14, 96, 38)
	cbtn.pressed.connect(func(): GameState.play_click(); close_modal())
	hdr.add_child(cbtn)

	var split := HBoxContainer.new()
	split.size_flags_vertical = Control.SIZE_EXPAND_FILL
	split.add_theme_constant_override("separation", 14)
	vb.add_child(split)

	# Left visual radar map (420x420)
	var map_box := _make_panel(Color(0.09, 0.18, 0.12, 1.0), Color(0.92, 0.76, 0.32, 0.65), 14)
	map_box.custom_minimum_size = Vector2(430.0, 430.0)
	split.add_child(map_box)

	var canvas := Control.new()
	canvas.set_anchors_preset(Control.PRESET_FULL_RECT)
	map_box.add_child(canvas)

	# Draw crossroads
	var ns := ColorRect.new()
	ns.color = Color(0.76, 0.70, 0.56, 0.45)
	ns.position = Vector2(204.0, 22.0)
	ns.size = Vector2(14.0, 380.0)
	canvas.add_child(ns)
	var ew := ColorRect.new()
	ew.color = Color(0.76, 0.70, 0.56, 0.45)
	ew.position = Vector2(28.0, 204.0)
	ew.size = Vector2(364.0, 14.0)
	canvas.add_child(ew)

	# Plot landmarks on map
	for lm in GameState.LANDMARKS:
		var mx := 211.0 + (float(lm["x"]) / 132.0) * 185.0
		var mz := 211.0 + (float(lm["z"]) / 132.0) * 185.0
		var dot := ColorRect.new()
		dot.color = lm["color"]
		dot.position = Vector2(mx - 6.0, mz - 6.0)
		dot.size = Vector2(12.0, 12.0)
		canvas.add_child(dot)

	# Plot live Player marker
	if _player != null:
		var px := 211.0 + (_player.global_position.x / 132.0) * 185.0
		var pz := 211.0 + (_player.global_position.z / 132.0) * 185.0
		var pmarker := _make_label("YOU", 11, Color(1.0, 1.0, 1.0), true)
		pmarker.position = Vector2(px - 14.0, pz - 16.0)
		canvas.add_child(pmarker)
		var pdot := ColorRect.new()
		pdot.color = Color(0.20, 0.85, 1.0)
		pdot.position = Vector2(px - 6.0, pz - 6.0)
		pdot.size = Vector2(12.0, 12.0)
		canvas.add_child(pdot)

	# Right scrollable fast-travel landmark list
	var scroll := ScrollContainer.new()
	scroll.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	split.add_child(scroll)

	var list_vb := VBoxContainer.new()
	list_vb.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	list_vb.add_theme_constant_override("separation", 8)
	scroll.add_child(list_vb)

	for lm in GameState.LANDMARKS:
		var lm_name := str(lm["name"])
		var lm_sub := str(lm["subtitle"])
		var target := Vector3(float(lm["x"]), 0.3, float(lm["z"]))
		# Offset slightly so player lands cleanly in front of landmarks
		if str(lm["id"]) == "temple":
			target = Vector3(0.0, 0.3, -36.5)
		elif str(lm["id"]) == "south_plaza":
			target = Vector3(0.0, 0.3, 71.0)
		elif str(lm["id"]) == "north_gate":
			target = Vector3(0.0, 0.3, -116.0)
		var btn := _make_btn("%s  —  %s" % [lm_name, lm_sub], Color(0.11, 0.18, 0.28), Color(0.95, 0.98, 1.0), 14, 380, 44)
		btn.alignment = HORIZONTAL_ALIGNMENT_LEFT
		btn.pressed.connect(func():
			GameState.play_click()
			close_modal()
			fast_travel_requested.emit(target, lm_name)
		)
		list_vb.add_child(btn)

	_open_modal(card)


# ------------------------------------------------------------------------------
# MISSIONS JOURNAL & PAUSE / QUALITY MODALS
# ------------------------------------------------------------------------------

func _open_missions_modal() -> void:
	var card := _make_panel(Color(0.05, 0.08, 0.14, 0.98), Color(0.95, 0.78, 0.30, 0.85), 18)
	card.custom_minimum_size = Vector2(780.0, 500.0)

	var vb := VBoxContainer.new()
	vb.add_theme_constant_override("separation", 10)
	card.add_child(vb)

	var hdr := HBoxContainer.new()
	vb.add_child(hdr)
	var t := _make_label("CHAPTER 01 MISSIONS — THE MYSTERY OF AMMON CARB", 18, Color(0.99, 0.85, 0.36), true)
	t.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	hdr.add_child(t)
	var cbtn := _make_btn("Close", Color(0.24, 0.28, 0.36), Color(1, 1, 1), 14, 96, 38)
	cbtn.pressed.connect(func(): GameState.play_click(); close_modal())
	hdr.add_child(cbtn)

	var scroll := ScrollContainer.new()
	scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	vb.add_child(scroll)

	var list := VBoxContainer.new()
	list.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	list.add_theme_constant_override("separation", 8)
	scroll.add_child(list)

	for m in GameState.MISSIONS:
		var mid := int(m["id"])
		var done := GameState.is_task_done(mid)
		var item := _make_panel(Color(0.08, 0.20, 0.14, 0.92) if done else Color(0.10, 0.14, 0.22, 0.92), Color(0.32, 0.88, 0.56, 0.75) if done else Color(0.35, 0.45, 0.62, 0.55), 12)
		list.add_child(item)
		var ivb := VBoxContainer.new()
		ivb.add_theme_constant_override("separation", 4)
		item.add_child(ivb)
		var prefix := "[DONE] " if done else "[%02d] " % mid
		ivb.add_child(_make_label(prefix + str(m["title"]) + "  (+%d Coins, +%d XP)" % [int(m["coins"]), int(m["xp"])], 15, Color(0.55, 0.98, 0.72) if done else Color(0.98, 0.88, 0.52), true))
		var desc := _make_label(str(m["description"]), 13, Color(0.86, 0.91, 0.97))
		desc.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		ivb.add_child(desc)

	_open_modal(card)


func _open_pause_modal() -> void:
	var card := _make_panel(Color(0.05, 0.08, 0.14, 0.98), Color(0.92, 0.74, 0.28, 0.85), 18)
	card.custom_minimum_size = Vector2(520.0, 390.0)

	var vb := VBoxContainer.new()
	vb.alignment = BoxContainer.ALIGNMENT_CENTER
	vb.add_theme_constant_override("separation", 12)
	card.add_child(vb)

	var h := _make_label("MINDVERSE SETTINGS", 22, Color(0.99, 0.85, 0.36), true)
	h.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	vb.add_child(h)

	var ql := _make_label("Mobile Visual Quality Preset:", 14, Color(0.84, 0.90, 0.98))
	ql.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	vb.add_child(ql)

	var qrow := HBoxContainer.new()
	qrow.alignment = BoxContainer.ALIGNMENT_CENTER
	qrow.add_theme_constant_override("separation", 10)
	vb.add_child(qrow)

	for pair in [["low", "Low (Fast)"], ["medium", "Balanced"], ["high", "Ultra HD"]]:
		var key: String = pair[0]
		var lbl: String = pair[1]
		var active := GameState.quality == key
		var qb := _make_btn(lbl, Color(0.94, 0.68, 0.14) if active else Color(0.14, 0.20, 0.30), Color(0.06, 0.04, 0.02) if active else Color(1, 1, 1), 14, 130, 42)
		qb.pressed.connect(func():
			GameState.quality = key
			GameState.save_game()
			GameState.play_click()
			quality_changed.emit(key)
			_open_pause_modal()
		)
		qrow.add_child(qb)

	var resume_btn := _make_btn("Resume Village Exploration", Color(0.16, 0.56, 0.42), Color(1, 1, 1), 16, 360, 48)
	resume_btn.pressed.connect(func(): GameState.play_click(); close_modal())
	vb.add_child(resume_btn)

	var title_btn := _make_btn("Save & Return to Title Screen", Color(0.18, 0.30, 0.48), Color(1, 1, 1), 15, 360, 44)
	title_btn.pressed.connect(func():
		GameState.save_game()
		GameState.play_click()
		get_tree().change_scene_to_file("res://scenes/Main.tscn")
	)
	vb.add_child(title_btn)

	var reset_btn := _make_btn("Reset Progress (New Game)", Color(0.56, 0.16, 0.20), Color(1, 1, 1), 14, 360, 40)
	reset_btn.pressed.connect(func():
		GameState.reset_save()
		GameState.play_click()
		get_tree().change_scene_to_file("res://scenes/Main.tscn")
	)
	vb.add_child(reset_btn)

	_open_modal(card)


# ------------------------------------------------------------------------------
# STYLING HELPERS
# ------------------------------------------------------------------------------

func _make_panel(bg: Color, border: Color, radius: int) -> PanelContainer:
	var p := PanelContainer.new()
	var sb := StyleBoxFlat.new()
	sb.bg_color = bg
	sb.border_color = border
	sb.set_border_width_all(2)
	sb.set_corner_radius_all(radius)
	sb.content_margin_left = 14
	sb.content_margin_right = 14
	sb.content_margin_top = 10
	sb.content_margin_bottom = 10
	p.add_theme_stylebox_override("panel", sb)
	return p


func _make_label(txt: String, font_sz: int, col: Color, is_bold: bool = false) -> Label:
	var l := Label.new()
	l.text = txt
	l.add_theme_font_size_override("font_size", font_sz)
	l.add_theme_color_override("font_color", col)
	if is_bold:
		l.add_theme_color_override("font_outline_color", Color(0.02, 0.04, 0.08, 0.85))
		l.add_theme_constant_override("outline_size", 2)
	return l


func _make_bar(fill_col: Color, val: float, max_v: float) -> ProgressBar:
	var bar := ProgressBar.new()
	bar.max_value = max_v
	bar.value = val
	bar.show_percentage = false
	bar.custom_minimum_size = Vector2(0.0, 9.0)
	var bg := StyleBoxFlat.new()
	bg.bg_color = Color(0.12, 0.16, 0.24, 0.9)
	bg.set_corner_radius_all(5)
	var fg := StyleBoxFlat.new()
	fg.bg_color = fill_col
	fg.set_corner_radius_all(5)
	bar.add_theme_stylebox_override("background", bg)
	bar.add_theme_stylebox_override("fill", fg)
	return bar


func _make_btn(txt: String, bg: Color, fg: Color, font_sz: int, min_w: int, min_h: int) -> Button:
	var b := Button.new()
	b.text = txt
	b.custom_minimum_size = Vector2(float(min_w), float(min_h))
	b.add_theme_font_size_override("font_size", font_sz)
	b.add_theme_color_override("font_color", fg)
	b.add_theme_color_override("font_hover_color", fg)
	b.add_theme_color_override("font_pressed_color", fg)
	_restyle_btn(b, bg)
	return b


func _restyle_btn(b: Button, bg: Color) -> void:
	var n := StyleBoxFlat.new()
	n.bg_color = bg
	n.set_corner_radius_all(12)
	n.border_color = Color(1.0, 1.0, 1.0, 0.22)
	n.set_border_width_all(1)
	var p := n.duplicate() as StyleBoxFlat
	p.bg_color = bg.lightened(0.16)
	b.add_theme_stylebox_override("normal", n)
	b.add_theme_stylebox_override("hover", p)
	b.add_theme_stylebox_override("pressed", p)
