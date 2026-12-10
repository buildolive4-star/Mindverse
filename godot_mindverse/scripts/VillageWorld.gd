extends Node3D

## MindVerse Ancient Knowledge Village Scene Orchestrator (Godot 4.3)
## Connects WorldBuilder, PlayerController, GameUI, and GameState:
## drives all 5 progressive Ammonium Carbonicum missions, NPC interactions,
## Knowledge Scroll #01, swinging Temple Bell, North Gate unsealing,
## mobile visual quality presets, and periodic auto-save.

@onready var world_env: WorldEnvironment = $WorldEnvironment
@onready var sun_light: DirectionalLight3D = $SunLight
@onready var builder: Node3D = $WorldBuilder
@onready var player: CharacterBody3D = $Player
@onready var ui: CanvasLayer = $GameUI

var _current_interact: Dictionary = {}
var _autosave_timer: float = 0.0
var _ashram_prompted_once: bool = false


func _ready() -> void:
	builder.player_ref = player
	builder.build_village()
	ui.bind_player(player)

	ui.interact_pressed.connect(_on_interact_pressed)
	ui.fast_travel_requested.connect(_on_fast_travel_requested)
	ui.quality_changed.connect(_apply_quality_preset)
	GameState.mission_completed.connect(_on_mission_completed)

	_setup_cinematic_sky()
	_apply_quality_preset(GameState.quality)
	_refresh_quest_beacon()
	ui.show_toast("Welcome to Ancient Knowledge Village! Walk to Mandapa Square ahead.")


func _setup_cinematic_sky() -> void:
	if world_env == null or world_env.environment == null:
		return
	var sky_shader := Shader.new()
	sky_shader.code = """
shader_type sky;

float hash2(vec2 p) {
	p = fract(p * vec2(127.1, 311.7));
	p += dot(p, p + 34.45);
	return fract(p.x * p.y);
}

float snoise(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	vec2 u = f * f * (3.0 - 2.0 * f);
	return mix(
		mix(hash2(i), hash2(i + vec2(1.0, 0.0)), u.x),
		mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x),
		u.y
	);
}

float fbm(vec2 p) {
	return 0.62 * snoise(p) + 0.38 * snoise(p * 2.18 + vec2(4.2, -2.7));
}

void sky() {
	vec3 dir = normalize(EYEDIR);
	float h = clamp(dir.y, 0.0, 1.0);
	vec3 horizon_col = vec3(0.84, 0.92, 0.99);
	vec3 mid_col = vec3(0.36, 0.66, 0.94);
	vec3 top_col = vec3(0.11, 0.36, 0.80);
	vec3 ground_col = vec3(0.34, 0.48, 0.27);

	vec3 col = mix(horizon_col, mid_col, smoothstep(0.0, 0.28, h));
	col = mix(col, top_col, smoothstep(0.24, 0.82, h));
	if (dir.y < 0.0) {
		col = mix(horizon_col, ground_col, smoothstep(0.0, -0.35, dir.y));
	}

	// Golden Sun Disc + Rayleigh Atmospheric Corona
	vec3 sun_dir = normalize(LIGHT0_DIRECTION);
	float sun_cos = max(dot(dir, sun_dir), 0.0);
	float corona = pow(sun_cos, 8.0) * 0.30 + pow(sun_cos, 72.0) * 0.65;
	float disc = smoothstep(0.9972, 0.9990, sun_cos);
	col += vec3(1.0, 0.86, 0.56) * corona;
	col = mix(col, vec3(1.0, 0.98, 0.92) * 1.4, disc);

	// Soft Sunlit Volumetric-Feel Drifting Cumulus Clouds
	if (dir.y > 0.025) {
		vec2 uv = dir.xz / (dir.y + 0.22) * 0.95 + vec2(TIME * 0.011, TIME * 0.005);
		float c1 = fbm(uv);
		float c2 = snoise(uv * 3.4 - vec2(TIME * 0.008, 0.0));
		float cloud = c1 * 0.78 + c2 * 0.22;
		float mask = smoothstep(0.49, 0.74, cloud) * smoothstep(0.025, 0.24, dir.y);
		vec3 cloud_shadow = vec3(0.76, 0.84, 0.93);
		vec3 cloud_lit = vec3(1.0, 0.97, 0.91);
		vec3 cloud_col = mix(cloud_shadow, cloud_lit, smoothstep(0.50, 0.78, cloud));
		cloud_col += vec3(0.26, 0.17, 0.06) * pow(sun_cos, 4.0);
		col = mix(col, cloud_col, mask * 0.72);
	}

	// Subtle warm golden horizon haze
	float haze = pow(1.0 - h, 5.0) * (0.28 + 0.35 * pow(sun_cos, 3.0));
	col = mix(col, vec3(0.95, 0.93, 0.87), clamp(haze, 0.0, 0.55));

	COLOR = col;
}
"""
	var sky_mat := ShaderMaterial.new()
	sky_mat.shader = sky_shader
	var sky := Sky.new()
	sky.sky_material = sky_mat
	world_env.environment.sky = sky


func _process(delta: float) -> void:
	if player == null or ui == null:
		return

	# Periodic position auto-save
	_autosave_timer += delta
	if _autosave_timer >= 8.0:
		_autosave_timer = 0.0
		GameState.player_pos = player.global_position
		GameState.player_yaw = player.camera_yaw
		GameState.save_game()

	if ui.is_modal_open():
		return

	# Keyboard E shortcut for Interact on desktop testing
	if Input.is_action_just_pressed("ui_accept") and not _current_interact.is_empty():
		_on_interact_pressed()

	var ppos := player.global_position
	_update_compass_and_proximity(ppos)
	_detect_nearest_interactable(ppos)


func _update_compass_and_proximity(ppos: Vector3) -> void:
	var target_info := GameState.get_active_quest_target()
	var tpos: Vector3 = target_info["pos"]
	var dist := Vector2(ppos.x - tpos.x, ppos.z - tpos.z).length()

	var to_target := Vector2(tpos.x - ppos.x, tpos.z - ppos.z)
	var target_angle := atan2(to_target.x, -to_target.y)
	var cam_fwd := Vector2(-sin(player.camera_yaw), -cos(player.camera_yaw))
	var cam_angle := atan2(cam_fwd.x, -cam_fwd.y)
	var diff := wrapf(target_angle - cam_angle, -PI, PI)
	ui.update_compass(str(target_info["name"]), dist, diff)

	# Mission 01: Auto-trigger upon entering Mandapa Square (0, 0)
	if not GameState.is_task_done(1) and Vector2(ppos.x, ppos.z).length() <= 10.5:
		GameState.complete_mission(1)
		ui.open_slide_viewer(1)
		return

	# Mission 02: Hint toast when arriving at Rishi Ashram (-28, -14)
	if GameState.is_task_done(1) and not GameState.is_task_done(2) and not _ashram_prompted_once:
		if Vector2(ppos.x + 28.0, ppos.z + 14.0).length() <= 9.5:
			_ashram_prompted_once = true
			ui.show_toast("You reached Rishi Ashram! Tap INTERACT to begin Quiz 01 & unlock Slide 02.")


func _detect_nearest_interactable(ppos: Vector3) -> void:
	_current_interact = {}
	var best_dist := 999.0

	# 1. Check all 4 NPCs
	for npc in GameState.NPCS:
		var npos: Vector3 = npc["pos"]
		var d := Vector2(ppos.x - npos.x, ppos.z - npos.z).length()
		if d < 5.0 and d < best_dist:
			best_dist = d
			_current_interact = {
				"type": "npc",
				"data": npc,
				"label": "Talk: " + str(npc["name"]),
			}

	# 2. Rishi Ashram Mission 02 Trigger Zone
	if GameState.is_task_done(1) and not GameState.is_task_done(2):
		var d_ash := Vector2(ppos.x + 28.0, ppos.z + 14.0).length()
		if d_ash < 9.5 and d_ash < best_dist:
			best_dist = d_ash
			_current_interact = {
				"type": "ashram_quiz",
				"label": "Ashram Trial: Start Quiz 01 (Slide 02)",
			}

	# 3. Knowledge Scroll #01 Pedestal (21, -20)
	var d_scroll := Vector2(ppos.x - 21.0, ppos.z + 20.0).length()
	if d_scroll < 4.8 and d_scroll < best_dist:
		best_dist = d_scroll
		_current_interact = {
			"type": "scroll",
			"label": "Inspect Knowledge Scroll #01" if not GameState.scroll_collected else "Read Study Slides Library",
		}

	# 4. Ancient Temple Bell (0, -40.8)
	var d_bell := Vector2(ppos.x, ppos.z + 40.8).length()
	if d_bell < 4.8 and d_bell < best_dist:
		best_dist = d_bell
		_current_interact = {
			"type": "bell",
			"label": "Ring Ancient Temple Bell" if GameState.is_task_done(5) else "Ring Temple Bell (Mission 05)",
		}

	# 5. North Zone 02 Forest Gate (0, -121)
	var d_gate := Vector2(ppos.x, ppos.z + 121.0).length()
	if d_gate < 6.0 and d_gate < best_dist:
		best_dist = d_gate
		_current_interact = {
			"type": "north_gate",
			"label": "Enter Zone 02 Forest Gate" if GameState.is_chapter_complete() else "Inspect Sealed Forest Gate",
		}

	if _current_interact.is_empty():
		ui.set_interact_prompt(false)
	else:
		ui.set_interact_prompt(true, str(_current_interact["label"]))


func _on_interact_pressed() -> void:
	if _current_interact.is_empty():
		return
	var kind := str(_current_interact["type"])

	if kind == "ashram_quiz":
		ui.open_quiz(1, 2, func():
			GameState.complete_mission(2)
			ui.open_slide_viewer(2)
		)
	elif kind == "npc":
		var npc: Dictionary = _current_interact["data"]
		var npc_id := str(npc["id"])
		if npc_id == "rishi_vedant":
			if not GameState.is_task_done(1):
				ui.open_dialogue(npc, false, "", Callable())
			elif not GameState.is_task_done(2):
				ui.open_dialogue(npc, true, "Take Quiz 01 (Unlock Slide 02)", func():
					ui.open_quiz(1, 2, func():
						GameState.complete_mission(2)
						ui.open_slide_viewer(2)
					)
				)
			elif not GameState.is_task_done(3):
				ui.open_dialogue(npc, true, "Take Quiz 02 (Unlock Slide 03)", func():
					ui.open_quiz(2, 3, func():
						GameState.complete_mission(3)
						ui.open_slide_viewer(3)
					)
				)
			else:
				ui.open_dialogue(npc, false, "", Callable())
		else:
			ui.open_dialogue(npc, false, "", Callable())

	elif kind == "scroll":
		if GameState.is_task_done(4):
			ui.open_slide_viewer(4)
		elif not GameState.is_task_done(3):
			ui.show_toast("Speak with Rishi Vedant and complete Mission 03 first!")
		else:
			ui.open_quiz(3, 4, func():
				GameState.complete_mission(4)
				builder.set_scroll_collected(true)
				ui.open_slide_viewer(4)
			)

	elif kind == "bell":
		builder.ring_temple_bell()
		GameState.play_bell()
		if GameState.is_task_done(5):
			ui.show_toast("The sacred brass bell echoes across Ancient Knowledge Village!")
		elif not GameState.is_task_done(4):
			ui.show_toast("Collect Knowledge Scroll #01 (Mission 04) before attempting the Temple Trial!")
		else:
			ui.open_quiz(4, 5, func():
				GameState.complete_mission(5)
				builder.set_north_gate_unlocked(true)
				ui.open_slide_viewer(5)
			)

	elif kind == "north_gate":
		if GameState.is_chapter_complete():
			GameState.play_coin()
			ui.show_toast("CHAPTER 01 MASTERED! All 10 Topics of Ammon Carb complete — Zone 02 awaits!")
		else:
			GameState.play_error()
			ui.show_toast("Complete all 5 village missions (%d/5 done) to unseal the Northern Gate!" % GameState.completed_task_ids.size())


func _on_mission_completed(task_id: int, slide_id: int, coins_awarded: int, xp_awarded: int) -> void:
	ui.show_toast("Mission 0%d Complete! Unlocked Slide 0%d (+%d Coins, +%d XP)" % [task_id, slide_id, coins_awarded, xp_awarded])
	builder.set_scroll_collected(GameState.scroll_collected)
	builder.set_north_gate_unlocked(GameState.is_chapter_complete())
	_refresh_quest_beacon()


func _refresh_quest_beacon() -> void:
	var target := GameState.get_active_quest_target()
	builder.set_quest_beacon_target(target["pos"], true)


func _on_fast_travel_requested(world_pos: Vector3, landmark_name: String) -> void:
	player.teleport_to(world_pos, PI)
	ui.show_toast("Fast traveled to " + landmark_name)


func _apply_quality_preset(preset: String) -> void:
	var vp := get_viewport()
	vp.screen_space_aa = Viewport.SCREEN_SPACE_AA_FXAA
	if preset == "low":
		sun_light.shadow_enabled = false
		if world_env != null and world_env.environment != null:
			world_env.environment.glow_enabled = false
			world_env.environment.fog_sun_scatter = 0.22
		vp.msaa_3d = Viewport.MSAA_DISABLED
		vp.scaling_3d_scale = 0.88
	elif preset == "high":
		sun_light.shadow_enabled = true
		sun_light.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_4_SPLITS
		sun_light.directional_shadow_max_distance = 128.0
		if world_env != null and world_env.environment != null:
			world_env.environment.glow_enabled = true
			world_env.environment.glow_intensity = 0.46
			world_env.environment.fog_sun_scatter = 0.45
		vp.msaa_3d = Viewport.MSAA_2X
		vp.scaling_3d_scale = 1.0
	else:
		# Balanced default — locked native 1.0 resolution + FXAA + 2-split soft sun shadows + cinematic bloom
		sun_light.shadow_enabled = true
		sun_light.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_2_SPLITS
		sun_light.directional_shadow_max_distance = 98.0
		if world_env != null and world_env.environment != null:
			world_env.environment.glow_enabled = true
			world_env.environment.glow_intensity = 0.38
			world_env.environment.fog_sun_scatter = 0.42
		vp.msaa_3d = Viewport.MSAA_DISABLED
		vp.scaling_3d_scale = 1.0
	if builder != null and builder.has_method("set_visual_quality"):
		builder.set_visual_quality(preset)
