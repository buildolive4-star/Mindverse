extends Node3D

## MindVerse 280m x 280m Ancient Knowledge Village World Builder (Godot 4.3)
## Loads all 20 bundled offline .glb models with automatic grounding, snug
## StaticBody3D colliders, PBR material cleanup, and stylized procedural fallbacks.
## Clean open sunlit meadow horizon (no outer cone mountains or outer pine trees).

const HALF_VILLAGE := 129.5

var _scene_cache: Dictionary = {}
var _mat_cache: Dictionary = {}

# Animated scene references driven in _process()
var crystal_relic: Node3D
var scroll_pedestal_scroll: Node3D
var temple_bell_pivot: Node3D
var bell_swing_amp: float = 0.0
var bell_swing_phase: float = 0.0

var quest_beacon: Node3D
var quest_beacon_ring: MeshInstance3D

var north_gate_barrier_mesh: MeshInstance3D
var north_gate_blocker: StaticBody3D

var npc_nodes: Dictionary = {} # id -> { "root": Node3D, "pos": Vector3, "base_y": float }
var cart_rig: Node3D
var cart_progress: float = 0.0
var cart_waypoints: Array[Vector3] = [
	Vector3(14.0, 0.0, 44.0),
	Vector3(46.0, 0.0, 44.0),
	Vector3(46.0, 0.0, -46.0),
	Vector3(-46.0, 0.0, -46.0),
	Vector3(-46.0, 0.0, 44.0),
	Vector3(-14.0, 0.0, 44.0),
]

var koi_fish: Array[Dictionary] = []
var birds: Array[Dictionary] = []
var _time_acc: float = 0.0
var player_ref: Node3D = null


func build_village() -> void:
	_build_ground_and_roads()
	_build_mandapa_square()
	_build_south_and_north_gates()
	_build_perimeter_walls()
	_build_ancient_temple_and_kund()
	_build_east_mirror_pond()
	_build_south_fountain_plaza()
	_build_west_sakura_pavilion()
	_build_east_artisan_bazaar()
	_build_wishing_well()
	_build_knowledge_scroll_case()
	_build_houses()
	_build_market_and_props()
	_build_torana_arches()
	_build_lanterns()
	_build_village_trees()
	_build_npcs()
	_build_living_cow_and_cart()
	_build_quest_beacon()
	_build_soaring_birds()
	set_scroll_collected(GameState.scroll_collected)
	set_north_gate_unlocked(GameState.is_chapter_complete())


func _process(delta: float) -> void:
	_time_acc += delta

	# Rotate central Ammonium Carbonicum crystal relic
	if crystal_relic != null:
		crystal_relic.rotation.y += delta * 0.65
		crystal_relic.position.y = 2.05 + sin(_time_acc * 2.1) * 0.14

	# Hover & spin Knowledge Scroll #01 until collected
	if scroll_pedestal_scroll != null and scroll_pedestal_scroll.visible:
		scroll_pedestal_scroll.rotation.y += delta * 1.4
		scroll_pedestal_scroll.position.y = 1.65 + sin(_time_acc * 3.0) * 0.12

	# Swing Ancient Temple Bell
	if temple_bell_pivot != null:
		if bell_swing_amp > 0.002:
			bell_swing_phase += delta * 6.5
			temple_bell_pivot.rotation.z = sin(bell_swing_phase) * bell_swing_amp
			bell_swing_amp = lerpf(bell_swing_amp, 0.0, delta * 0.9)
		else:
			temple_bell_pivot.rotation.z = sin(_time_acc * 1.1) * 0.03

	# Pulse golden Quest Beacon
	if quest_beacon != null and quest_beacon.visible:
		if quest_beacon_ring != null:
			quest_beacon_ring.rotation.y += delta * 1.3
			var sc := 1.0 + sin(_time_acc * 3.2) * 0.12
			quest_beacon_ring.scale = Vector3(sc, 1.0, sc)

	# Gentle idle breathing on NPCs
	for id_key in npc_nodes.keys():
		var info: Dictionary = npc_nodes[id_key]
		var n: Node3D = info["root"]
		if n != null:
			n.position.y = float(info["base_y"]) + sin(_time_acc * 2.0 + float(info["phase"])) * 0.03

	# Animate Cow & Hand Cart circling main boulevard (yields if player is close)
	_update_cow_cart(delta)

	# Animate Koi fish swimming in Sacred Kund & Mirror Pond
	for f in koi_fish:
		var node: Node3D = f["node"]
		var center: Vector3 = f["center"]
		var rad: float = float(f["radius"])
		var spd: float = float(f["speed"])
		var ph: float = float(f["phase"])
		var ang := _time_acc * spd + ph
		var next_pos := Vector3(center.x + cos(ang) * rad, center.y, center.z + sin(ang) * rad)
		node.position = next_pos
		node.rotation.y = -ang

	# Soaring sky birds
	for b in birds:
		var bnode: Node3D = b["node"]
		var ang := _time_acc * float(b["speed"]) + float(b["phase"])
		var r := float(b["radius"])
		var cx := float(b["cx"])
		var cz := float(b["cz"])
		bnode.position = Vector3(cx + cos(ang) * r, float(b["alt"]) + sin(_time_acc * 1.4 + float(b["phase"])) * 1.8, cz + sin(ang) * r)
		bnode.rotation.y = -ang + PI * 0.5


func ring_temple_bell() -> void:
	bell_swing_amp = 0.52
	bell_swing_phase = 0.0


func set_scroll_collected(collected: bool) -> void:
	if scroll_pedestal_scroll != null:
		scroll_pedestal_scroll.visible = not collected


func set_north_gate_unlocked(unlocked: bool) -> void:
	if north_gate_barrier_mesh != null:
		north_gate_barrier_mesh.visible = not unlocked
	if north_gate_blocker != null:
		var shape_node := north_gate_blocker.get_node_or_null("CollisionShape3D") as CollisionShape3D
		if shape_node != null:
			shape_node.disabled = unlocked


func set_quest_beacon_target(world_pos: Vector3, visible_flag: bool = true) -> void:
	if quest_beacon == null:
		return
	quest_beacon.visible = visible_flag
	quest_beacon.position = Vector3(world_pos.x, 0.05, world_pos.z)


# ------------------------------------------------------------------------------
# TERRAIN, ROADS & WATER SHADERS
# ------------------------------------------------------------------------------

func _build_ground_and_roads() -> void:
	# Wide 440m x 440m sunlit meadow ground with procedural shader blending cobblestone avenues
	var ground_body := StaticBody3D.new()
	ground_body.name = "VillageGround"
	add_child(ground_body)

	var col := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(440.0, 2.0, 440.0)
	col.shape = box
	col.position = Vector3(0.0, -1.0, 0.0)
	ground_body.add_child(col)

	var mesh_inst := MeshInstance3D.new()
	var plane := PlaneMesh.new()
	plane.size = Vector2(440.0, 440.0)
	plane.subdivide_width = 8
	plane.subdivide_depth = 8
	mesh_inst.mesh = plane

	var shader := Shader.new()
	shader.code = """
shader_type spatial;
render_mode diffuse_burley, specular_schlick_ggx;

varying vec3 world_pos;

float hash21(vec2 p) {
	p = fract(p * vec2(123.34, 456.21));
	p += dot(p, p + 45.32);
	return fract(p.x * p.y);
}

float noise2d(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	float a = hash21(i);
	float b = hash21(i + vec2(1.0, 0.0));
	float c = hash21(i + vec2(0.0, 1.0));
	float d = hash21(i + vec2(1.0, 1.0));
	return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

void vertex() {
	world_pos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}

void fragment() {
	vec2 p = world_pos.xz;
	float n1 = noise2d(p * 0.045);
	float n2 = noise2d(p * 0.22);
	float n3 = noise2d(p * 1.15);

	// Lush warm sunlit meadow grass
	vec3 grass_dark = vec3(0.24, 0.48, 0.19);
	vec3 grass_mid  = vec3(0.36, 0.62, 0.24);
	vec3 grass_sun  = vec3(0.49, 0.69, 0.29);
	vec3 grass_col = mix(grass_dark, grass_mid, n1);
	grass_col = mix(grass_col, grass_sun, n2 * 0.55);
	grass_col += (n3 - 0.5) * 0.04;

	// Stone avenues & courtyards mask
	float road = 0.0;
	// Main North-South Avenue (x in [-4.5, 4.5], z in [-126, 94])
	if (p.y > -126.0 && p.y < 94.0) {
		road = max(road, 1.0 - smoothstep(3.6, 5.2, abs(p.x)));
	}
	// Main East-West Avenue (z in [-4.5, 4.5], x in [-96, 96])
	if (abs(p.x) < 96.0) {
		road = max(road, 1.0 - smoothstep(3.6, 5.2, abs(p.y)));
	}
	// Central Mandapa Square plaza
	road = max(road, 1.0 - smoothstep(12.2, 14.2, length(p)));
	// South Fountain Plaza
	road = max(road, 1.0 - smoothstep(10.0, 12.2, length(p - vec2(0.0, 78.0))));
	// Rishi Ashram courtyard + connecting path
	road = max(road, 1.0 - smoothstep(7.5, 9.5, length(p - vec2(-25.0, -12.0))));
	if (p.x > -28.0 && p.x < 0.0) {
		road = max(road, 1.0 - smoothstep(2.0, 3.2, abs(p.y + 11.0)));
	}
	// Knowledge House plaza + spur
	road = max(road, 1.0 - smoothstep(7.0, 9.0, length(p - vec2(22.0, -22.0))));
	if (p.x > 0.0 && p.x < 24.0) {
		road = max(road, 1.0 - smoothstep(2.0, 3.2, abs(p.y + 20.0)));
	}
	// Market square
	road = max(road, 1.0 - smoothstep(8.0, 10.5, length(p - vec2(28.0, 8.0))));
	// Temple courtyard
	road = max(road, 1.0 - smoothstep(10.5, 12.8, length(p - vec2(0.0, -44.0))));
	// Outer boulevard ring at +/-46m
	if (abs(p.x) < 49.0 && abs(p.y) < 49.0) {
		float ring_x = 1.0 - smoothstep(2.2, 3.4, abs(abs(p.x) - 46.0));
		float ring_z = 1.0 - smoothstep(2.2, 3.4, abs(abs(p.y) - 45.0));
		road = max(road, max(ring_x, ring_z) * 0.88);
	}

	// Warm carved sandstone cobblestone pattern
	vec2 tile_uv = p * 0.95;
	vec2 tile_id = floor(tile_uv);
	vec2 tile_f = fract(tile_uv);
	float seam = smoothstep(0.04, 0.11, tile_f.x) * smoothstep(0.04, 0.11, 1.0 - tile_f.x)
		* smoothstep(0.04, 0.11, tile_f.y) * smoothstep(0.04, 0.11, 1.0 - tile_f.y);
	float tone = hash21(tile_id) * 0.11 - 0.05;
	vec3 stone_base = vec3(0.76, 0.70, 0.59) + vec3(tone);
	vec3 grout = vec3(0.51, 0.47, 0.40);
	vec3 cobble = mix(grout, stone_base, seam);

	ALBEDO = mix(grass_col, cobble, clamp(road, 0.0, 1.0));
	ROUGHNESS = mix(0.92, 0.76, clamp(road, 0.0, 1.0));
	METALLIC = 0.0;
}
"""
	var mat := ShaderMaterial.new()
	mat.shader = shader
	mesh_inst.material_override = mat
	mesh_inst.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	ground_body.add_child(mesh_inst)


func _create_water_material() -> ShaderMaterial:
	var shader := Shader.new()
	shader.code = """
shader_type spatial;
render_mode blend_mix, specular_schlick_ggx;

void fragment() {
	vec2 uv = UV * 14.0;
	float wave = sin(uv.x + TIME * 1.8) * cos(uv.y - TIME * 1.4) * 0.5 + 0.5;
	float shimmer = sin(uv.x * 2.3 - TIME * 2.4 + uv.y * 1.9) * 0.5 + 0.5;
	vec3 deep = vec3(0.06, 0.36, 0.54);
	vec3 shallow = vec3(0.14, 0.62, 0.76);
	ALBEDO = mix(deep, shallow, wave * 0.6 + shimmer * 0.25);
	ROUGHNESS = 0.12;
	METALLIC = 0.18;
	ALPHA = 0.88;
}
"""
	var sm := ShaderMaterial.new()
	sm.shader = shader
	return sm


func _get_mat(key: String, color: Color, roughness: float = 0.78, metallic: float = 0.0, emission: Color = Color.BLACK, emission_energy: float = 0.0) -> StandardMaterial3D:
	if _mat_cache.has(key):
		return _mat_cache[key]
	var m := StandardMaterial3D.new()
	m.albedo_color = color
	m.roughness = roughness
	m.metallic = metallic
	if emission_energy > 0.0:
		m.emission_enabled = true
		m.emission = emission
		m.emission_energy_multiplier = emission_energy
	_mat_cache[key] = m
	return m


# ------------------------------------------------------------------------------
# GLB LOADER + NORMALIZER + SNUG COLLIDER + FALLBACKS
# ------------------------------------------------------------------------------

func _load_glb_scene(key: String) -> PackedScene:
	if _scene_cache.has(key):
		return _scene_cache[key]
	var path := "res://assets/models/%s.glb" % key
	if ResourceLoader.exists(path):
		var res := ResourceLoader.load(path)
		if res is PackedScene:
			_scene_cache[key] = res
			return res
	_scene_cache[key] = null
	return null


func _compute_visual_aabb(node: Node3D) -> AABB:
	var result := AABB()
	var has_any := false
	var stack: Array[Node] = [node]
	var inv_root := node.global_transform.affine_inverse() if node.is_inside_tree() else Transform3D.IDENTITY
	while not stack.is_empty():
		var cur: Node = stack.pop_back()
		if cur is MeshInstance3D:
			var mi := cur as MeshInstance3D
			if mi.mesh != null:
				var aabb := mi.mesh.get_aabb()
				var xform := Transform3D.IDENTITY
				var p: Node = mi
				while p != null and p != node:
					if p is Node3D:
						xform = (p as Node3D).transform * xform
					p = p.get_parent()
				var corners := [
					xform * Vector3(aabb.position.x, aabb.position.y, aabb.position.z),
					xform * Vector3(aabb.end.x, aabb.position.y, aabb.position.z),
					xform * Vector3(aabb.position.x, aabb.end.y, aabb.position.z),
					xform * Vector3(aabb.position.x, aabb.position.y, aabb.end.z),
					xform * Vector3(aabb.end.x, aabb.end.y, aabb.position.z),
					xform * Vector3(aabb.end.x, aabb.position.y, aabb.end.z),
					xform * Vector3(aabb.position.x, aabb.end.y, aabb.end.z),
					xform * Vector3(aabb.end.x, aabb.end.y, aabb.end.z),
				]
				for c in corners:
					if not has_any:
						result = AABB(c, Vector3.ZERO)
						has_any = true
					else:
						result = result.expand(c)
		for child in cur.get_children():
			stack.append(child)
	var _unused := inv_root
	return result if has_any else AABB(Vector3(-0.5, 0.0, -0.5), Vector3(1.0, 2.0, 1.0))


func _tune_glb_materials(node: Node, cast_shadows: bool = true, asset_key: String = "") -> void:
	var is_dielectric := (
		asset_key.begins_with("house_")
		or asset_key.begins_with("tree_")
		or asset_key.begins_with("rock_")
		or asset_key in ["cow", "wooden_cart", "hand_cart", "village_gate", "symbol_stone", "flower_clump"]
	)
	var stack: Array[Node] = [node]
	while not stack.is_empty():
		var cur: Node = stack.pop_back()
		if cur is MeshInstance3D:
			var mi := cur as MeshInstance3D
			mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if cast_shadows else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			mi.visibility_range_end = 160.0
			mi.visibility_range_fade_mode = GeometryInstance3D.VISIBILITY_RANGE_FADE_DISABLED
			if mi.mesh != null:
				var sc := mi.mesh.get_surface_count()
				for s_idx in range(sc):
					var base_mat := mi.get_active_material(s_idx)
					if base_mat is StandardMaterial3D:
						var sm := (base_mat as StandardMaterial3D).duplicate() as StandardMaterial3D
						sm.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
						if is_dielectric:
							sm.metallic = 0.0
							sm.roughness = maxf(sm.roughness, 0.76)
						else:
							sm.metallic = minf(sm.metallic, 0.25)
							sm.roughness = maxf(sm.roughness, 0.45)
						if asset_key == "village_gate":
							sm.albedo_color = Color(0.92, 0.86, 0.77)
						elif asset_key == "tree_pink":
							var mname := sm.resource_name.to_lower()
							if mname.contains("leave") or mname.contains("leaf") or mname.contains("blossom") or mname.contains("petal"):
								sm.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR
								sm.alpha_scissor_threshold = 0.45
								sm.cull_mode = BaseMaterial3D.CULL_DISABLED
								sm.albedo_color = Color(0.97, 0.68, 0.79)
						mi.set_surface_override_material(s_idx, sm)
		for child in cur.get_children():
			stack.append(child)


func _spawn_glb(key: String, pos: Vector3, rot_y: float, target_height: float, collider_scale: float = 0.0, cast_shadows: bool = true, parent_node: Node3D = null) -> Node3D:
	var host := Node3D.new()
	host.position = pos
	host.rotation.y = rot_y
	if parent_node != null:
		parent_node.add_child(host)
	else:
		add_child(host)

	var packed := _load_glb_scene(key)
	if packed != null:
		var inst := packed.instantiate() as Node3D
		if inst != null:
			host.add_child(inst)
			var aabb := _compute_visual_aabb(inst)
			var h := maxf(0.05, aabb.size.y)
			var s := target_height / h
			inst.scale = Vector3(s, s, s)
			var center_x := (aabb.position.x + aabb.end.x) * 0.5 * s
			var center_z := (aabb.position.z + aabb.end.z) * 0.5 * s
			var min_y := aabb.position.y * s
			inst.position = Vector3(-center_x, -min_y, -center_z)
			_tune_glb_materials(inst, cast_shadows, key)

			if collider_scale > 0.0:
				var sb := StaticBody3D.new()
				var cs := CollisionShape3D.new()
				var bx := BoxShape3D.new()
				var w := maxf(0.6, aabb.size.x * s * collider_scale)
				var d := maxf(0.6, aabb.size.z * s * collider_scale)
				bx.size = Vector3(w, target_height, d)
				cs.shape = bx
				cs.position = Vector3(0.0, target_height * 0.5, 0.0)
				sb.add_child(cs)
				host.add_child(sb)
			return host

	# Graceful stylized fallback if .glb isn't downloaded locally
	_build_fallback_prop(host, key, target_height, collider_scale)
	return host


func _build_fallback_prop(host: Node3D, key: String, h: float, collider_scale: float) -> void:
	if key.begins_with("house"):
		var w := h * 1.25
		var d := h * 1.05
		var wall_h := h * 0.58
		_add_box(host, Vector3(w, wall_h, d), Vector3(0, wall_h * 0.5, 0), _get_mat("fb_wall", Color(0.93, 0.87, 0.76)))
		_add_prism_roof(host, w + 0.9, h * 0.45, d + 0.9, Vector3(0, wall_h, 0), _get_mat("fb_roof", Color(0.64, 0.25, 0.16)))
		_add_box(host, Vector3(1.3, 2.2, 0.2), Vector3(0, 1.1, d * 0.5 + 0.05), _get_mat("fb_door", Color(0.36, 0.21, 0.11)))
		if collider_scale > 0.0:
			_add_static_box(host, Vector3(w * collider_scale, h, d * collider_scale), Vector3(0, h * 0.5, 0))
	elif key.begins_with("tree"):
		var trunk_h := h * 0.42
		_add_cyl(host, h * 0.045, h * 0.07, trunk_h, Vector3(0, trunk_h * 0.5, 0), _get_mat("fb_bark", Color(0.38, 0.26, 0.16)))
		var leaf_col := Color(0.95, 0.62, 0.76) if key == "tree_pink" else Color(0.24, 0.56, 0.24)
		_add_sphere(host, h * 0.30, Vector3(0, h * 0.66, 0), _get_mat("fb_leaf_" + key, leaf_col, 0.88))
		_add_sphere(host, h * 0.22, Vector3(h * 0.15, h * 0.56, h * 0.10), _get_mat("fb_leaf_" + key, leaf_col, 0.88))
		if collider_scale > 0.0:
			_add_static_cyl(host, maxf(0.45, h * 0.08), trunk_h, Vector3(0, trunk_h * 0.5, 0))
	elif key == "pink_crystal":
		var mat := _get_mat("fb_crystal", Color(0.97, 0.48, 0.78), 0.18, 0.25, Color(0.96, 0.42, 0.74), 1.4)
		_add_cyl(host, 0.05, 0.45, h, Vector3(0, h * 0.5, 0), mat, 6)
		var side1 := _add_cyl(host, 0.04, 0.28, h * 0.72, Vector3(0.35, h * 0.34, 0.1), mat, 6)
		side1.rotation.z = -0.35
		var side2 := _add_cyl(host, 0.04, 0.25, h * 0.64, Vector3(-0.32, h * 0.3, -0.14), mat, 6)
		side2.rotation.z = 0.38
	elif key == "village_gate":
		var stone := _get_mat("fb_gate_stone", Color(0.76, 0.67, 0.53))
		var gold := _get_mat("fb_gold", Color(0.92, 0.72, 0.24), 0.3, 0.7)
		_add_box(host, Vector3(1.5, h * 0.86, 1.5), Vector3(-4.2, h * 0.43, 0), stone)
		_add_box(host, Vector3(1.5, h * 0.86, 1.5), Vector3(4.2, h * 0.43, 0), stone)
		_add_box(host, Vector3(11.4, 1.4, 2.0), Vector3(0, h * 0.88, 0), stone)
		_add_box(host, Vector3(12.2, 0.45, 2.4), Vector3(0, h * 0.98, 0), gold)
		_add_static_box(host, Vector3(1.6, h, 1.6), Vector3(-4.2, h * 0.5, 0))
		_add_static_box(host, Vector3(1.6, h, 1.6), Vector3(4.2, h * 0.5, 0))
	elif key == "cow":
		var white := _get_mat("fb_cow", Color(0.94, 0.90, 0.84))
		_add_box(host, Vector3(0.75, 0.65, 1.45), Vector3(0, 0.82, 0), white)
		_add_box(host, Vector3(0.45, 0.45, 0.5), Vector3(0, 1.0, 0.92), white)
	elif key == "wooden_cart" or key == "hand_cart":
		var wood := _get_mat("fb_wood", Color(0.48, 0.30, 0.16))
		_add_box(host, Vector3(1.5, 0.45, 2.2), Vector3(0, 0.72, 0), wood)
		_add_cyl(host, 0.42, 0.42, 0.14, Vector3(-0.82, 0.42, 0), wood).rotation.z = PI * 0.5
		_add_cyl(host, 0.42, 0.42, 0.14, Vector3(0.82, 0.42, 0), wood).rotation.z = PI * 0.5
	elif key == "rock_wall" or key == "rock_pile" or key == "symbol_stone":
		_add_box(host, Vector3(h * 1.4, h, h * 0.65), Vector3(0, h * 0.5, 0), _get_mat("fb_rock", Color(0.58, 0.55, 0.50), 0.92))
		if collider_scale > 0.0:
			_add_static_box(host, Vector3(h * 1.35, h, h * 0.65), Vector3(0, h * 0.5, 0))


# ------------------------------------------------------------------------------
# VILLAGE LANDMARKS & ARCHITECTURE
# ------------------------------------------------------------------------------

func _build_mandapa_square() -> void:
	var root := Node3D.new()
	root.name = "MandapaSquare"
	add_child(root)

	var sandstone := _get_mat("sandstone", Color(0.86, 0.78, 0.63), 0.78)
	var sandstone_dark := _get_mat("sandstone_dark", Color(0.68, 0.58, 0.44), 0.82)
	var gold := _get_mat("gold_accent", Color(0.94, 0.75, 0.25), 0.28, 0.72)

	# Stepped circular central dais
	_add_cyl(root, 4.4, 4.7, 0.36, Vector3(0, 0.18, 0), sandstone_dark, 24)
	_add_cyl(root, 3.2, 3.4, 0.42, Vector3(0, 0.55, 0), sandstone, 24)
	_add_cyl(root, 1.35, 1.55, 0.92, Vector3(0, 1.16, 0), sandstone_dark, 16)
	_add_cyl(root, 1.55, 1.55, 0.14, Vector3(0, 1.66, 0), gold, 16)
	_add_static_cyl(root, 1.7, 2.4, Vector3(0, 1.2, 0))

	# Floating Ammonium Carbonicum Pink Crystal Relic
	crystal_relic = _spawn_glb("pink_crystal", Vector3(0.0, 2.05, 0.0), 0.0, 2.1, 0.0, false, root)

	# Four carved corner stone pillars around the dais
	for ang_idx in range(4):
		var a := deg_to_rad(45.0 + ang_idx * 90.0)
		var px := cos(a) * 10.5
		var pz := sin(a) * 10.5
		_add_box(root, Vector3(0.9, 0.5, 0.9), Vector3(px, 0.25, pz), sandstone_dark)
		_add_cyl(root, 0.28, 0.32, 3.6, Vector3(px, 2.2, pz), sandstone, 10)
		_add_sphere(root, 0.34, Vector3(px, 4.25, pz), _get_mat("warm_lamp", Color(1.0, 0.92, 0.68), 0.2, 0.0, Color(1.0, 0.78, 0.35), 2.2))
		_add_static_cyl(root, 0.45, 4.2, Vector3(px, 2.1, pz))


func _build_south_and_north_gates() -> void:
	# Main South Village Entrance Gate
	_spawn_glb("village_gate", Vector3(0.0, 0.0, 58.0), 0.0, 8.8, 0.0, true)
	_add_static_box(self, Vector3(1.8, 7.0, 2.0), Vector3(-4.6, 3.5, 58.0))
	_add_static_box(self, Vector3(1.8, 7.0, 2.0), Vector3(4.6, 3.5, 58.0))
	_spawn_glb("symbol_stone", Vector3(-8.2, 0.0, 61.5), 0.35, 3.0, 0.75)
	_spawn_glb("symbol_stone", Vector3(8.2, 0.0, 61.5), -0.35, 3.0, 0.75)

	# North Zone 02 Forest Gate (Sealed until all 5 missions complete)
	_spawn_glb("village_gate", Vector3(0.0, 0.0, -124.0), PI, 9.2, 0.0, true)
	_add_static_box(self, Vector3(1.8, 7.2, 2.0), Vector3(-4.8, 3.6, -124.0))
	_add_static_box(self, Vector3(1.8, 7.2, 2.0), Vector3(4.8, 3.6, -124.0))

	# Translucent Golden-Ruby Seal Barrier across the North Gate doorway
	north_gate_barrier_mesh = MeshInstance3D.new()
	var bmesh := BoxMesh.new()
	bmesh.size = Vector3(7.4, 5.6, 0.35)
	north_gate_barrier_mesh.mesh = bmesh
	north_gate_barrier_mesh.position = Vector3(0.0, 2.8, -124.0)
	var bmat := StandardMaterial3D.new()
	bmat.albedo_color = Color(0.98, 0.42, 0.28, 0.36)
	bmat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	bmat.emission_enabled = true
	bmat.emission = Color(1.0, 0.56, 0.25)
	bmat.emission_energy_multiplier = 1.8
	north_gate_barrier_mesh.material_override = bmat
	add_child(north_gate_barrier_mesh)

	north_gate_blocker = StaticBody3D.new()
	north_gate_blocker.name = "NorthGateBlocker"
	north_gate_blocker.position = Vector3(0.0, 2.8, -124.0)
	var bcol := CollisionShape3D.new()
	bcol.name = "CollisionShape3D"
	var bshape := BoxShape3D.new()
	bshape.size = Vector3(7.6, 5.8, 0.9)
	bcol.shape = bshape
	north_gate_blocker.add_child(bcol)
	add_child(north_gate_blocker)


func _build_perimeter_walls() -> void:
	# Clean low scenic stone wall boundary at +/- 129.5m (open sunlit meadow beyond—zero ugly cone mountains!)
	var wall_mat := _get_mat("perim_wall", Color(0.68, 0.63, 0.56), 0.9)
	var cap_mat := _get_mat("perim_cap", Color(0.79, 0.72, 0.61), 0.82)
	var dist := HALF_VILLAGE

	# East & West continuous low perimeter walls
	for side in [-1.0, 1.0]:
		var x := side * dist
		_add_box(self, Vector3(1.2, 2.1, dist * 2.0), Vector3(x, 1.05, 0.0), wall_mat)
		_add_box(self, Vector3(1.45, 0.28, dist * 2.0), Vector3(x, 2.2, 0.0), cap_mat)
		_add_static_box(self, Vector3(1.6, 4.5, dist * 2.0), Vector3(x, 2.25, 0.0))

	# South continuous low wall
	_add_box(self, Vector3(dist * 2.0, 2.1, 1.2), Vector3(0.0, 1.05, dist), wall_mat)
	_add_box(self, Vector3(dist * 2.0, 0.28, 1.45), Vector3(0.0, 2.2, dist), cap_mat)
	_add_static_box(self, Vector3(dist * 2.0, 4.5, 1.6), Vector3(0.0, 2.25, dist))

	# North wall with open gateway in center (-5.5 to +5.5)
	var seg_w := dist - 5.5
	for side in [-1.0, 1.0]:
		var cx := side * (5.5 + seg_w * 0.5)
		_add_box(self, Vector3(seg_w, 2.1, 1.2), Vector3(cx, 1.05, -dist), wall_mat)
		_add_box(self, Vector3(seg_w, 0.28, 1.45), Vector3(cx, 2.2, -dist), cap_mat)
		_add_static_box(self, Vector3(seg_w, 4.5, 1.6), Vector3(cx, 2.25, -dist))

	# Accent natural rock_wall & rock_pile clusters near corners
	var corner_rocks := [
		Vector3(-124.0, 0.0, -124.0),
		Vector3(124.0, 0.0, -124.0),
		Vector3(-124.0, 0.0, 124.0),
		Vector3(124.0, 0.0, 124.0),
	]
	for cr in corner_rocks:
		_spawn_glb("rock_pile", cr, randf() * TAU, 3.2, 0.7)


func _build_ancient_temple_and_kund() -> void:
	var root := Node3D.new()
	root.name = "AncientTemple"
	root.position = Vector3(0.0, 0.0, -48.0)
	add_child(root)

	var stone := _get_mat("temple_stone", Color(0.87, 0.77, 0.60), 0.76)
	var trim := _get_mat("temple_trim", Color(0.72, 0.42, 0.22), 0.74)
	var gold := _get_mat("gold_accent", Color(0.94, 0.75, 0.25), 0.28, 0.72)

	# Stepped plinth
	_add_box(root, Vector3(13.0, 0.55, 13.0), Vector3(0, 0.275, 0), stone)
	_add_box(root, Vector3(11.4, 0.55, 11.4), Vector3(0, 0.825, 0), trim)
	# Sanctum core
	_add_box(root, Vector3(7.4, 5.2, 7.2), Vector3(0, 3.6, -1.2), stone)
	_add_static_box(root, Vector3(7.8, 5.8, 7.6), Vector3(0, 2.9, -1.2))

	# Stepped Shikhara spire
	_add_box(root, Vector3(6.2, 1.5, 6.0), Vector3(0, 6.9, -1.2), trim)
	_add_box(root, Vector3(4.6, 1.5, 4.5), Vector3(0, 8.3, -1.2), stone)
	_add_box(root, Vector3(3.0, 1.4, 3.0), Vector3(0, 9.7, -1.2), trim)
	_add_cyl(root, 0.12, 0.9, 1.8, Vector3(0, 11.2, -1.2), gold, 12)
	_add_sphere(root, 0.45, Vector3(0, 12.15, -1.2), gold)

	# Front Mandapa Porch Pillars + Arch Beam
	for px in [-3.4, 3.4]:
		_add_cyl(root, 0.34, 0.38, 4.6, Vector3(px, 3.3, 4.2), stone, 10)
		_add_static_cyl(root, 0.42, 4.6, Vector3(px, 3.3, 4.2))
	_add_box(root, Vector3(8.4, 0.65, 1.2), Vector3(0, 5.8, 4.2), trim)

	# Hanging Ancient Brass Temple Bell at world (0, 0, -40.8) -> local (0, 4.9, 7.2)
	var bell_arch := Node3D.new()
	bell_arch.position = Vector3(0.0, 0.0, 7.2)
	root.add_child(bell_arch)
	_add_cyl(bell_arch, 0.18, 0.22, 3.9, Vector3(-1.4, 1.95, 0), trim, 8)
	_add_cyl(bell_arch, 0.18, 0.22, 3.9, Vector3(1.4, 1.95, 0), trim, 8)
	_add_box(bell_arch, Vector3(3.4, 0.35, 0.45), Vector3(0, 3.95, 0), gold)

	temple_bell_pivot = Node3D.new()
	temple_bell_pivot.position = Vector3(0.0, 3.78, 0.0)
	bell_arch.add_child(temple_bell_pivot)
	_add_cyl(temple_bell_pivot, 0.05, 0.05, 0.65, Vector3(0, -0.32, 0), gold, 8)
	_add_cyl(temple_bell_pivot, 0.22, 0.56, 0.85, Vector3(0, -0.95, 0), gold, 14)
	_add_sphere(temple_bell_pivot, 0.16, Vector3(0, -1.36, 0), _get_mat("bell_clapper", Color(0.55, 0.38, 0.12), 0.3, 0.8))

	# Sacred Temple Kund (Stepwell Water Basin) at world (-16, 0, -44)
	var kund := Node3D.new()
	kund.position = Vector3(-16.0, 0.0, -44.0)
	add_child(kund)
	_add_box(kund, Vector3(12.2, 0.45, 12.2), Vector3(0, 0.22, 0), stone)
	var water := MeshInstance3D.new()
	var wp := PlaneMesh.new()
	wp.size = Vector2(10.4, 10.4)
	water.mesh = wp
	water.position = Vector3(0.0, 0.47, 0.0)
	water.material_override = _create_water_material()
	kund.add_child(water)
	_spawn_koi_group(Vector3(-16.0, 0.42, -44.0), 3.4, 5)


func _build_east_mirror_pond() -> void:
	var pond := Node3D.new()
	pond.name = "EastMirrorPond"
	pond.position = Vector3(28.0, 0.0, -82.0)
	add_child(pond)

	var rim_mat := _get_mat("pond_rim", Color(0.68, 0.64, 0.57), 0.88)
	_add_cyl(pond, 13.8, 14.4, 0.36, Vector3(0, 0.16, 0), rim_mat, 28)

	var water := MeshInstance3D.new()
	var cyl := CylinderMesh.new()
	cyl.top_radius = 12.6
	cyl.bottom_radius = 12.6
	cyl.height = 0.14
	cyl.radial_segments = 28
	water.mesh = cyl
	water.position = Vector3(0.0, 0.34, 0.0)
	water.material_override = _create_water_material()
	pond.add_child(water)

	# Floating lotus lily pads
	var pad_mat := _get_mat("lotus_pad", Color(0.18, 0.54, 0.24), 0.7)
	var flower_mat := _get_mat("lotus_flower", Color(0.98, 0.58, 0.76), 0.4)
	for i in range(9):
		var a := float(i) * TAU / 9.0 + 0.3
		var r := 4.0 + fmod(float(i) * 2.3, 6.2)
		var px := cos(a) * r
		var pz := sin(a) * r
		_add_cyl(pond, 0.65, 0.65, 0.05, Vector3(px, 0.43, pz), pad_mat, 10)
		if i % 2 == 0:
			_add_sphere(pond, 0.22, Vector3(px, 0.56, pz), flower_mat)

	_spawn_koi_group(Vector3(28.0, 0.36, -82.0), 6.4, 7)


func _spawn_koi_group(center: Vector3, max_radius: float, count: int) -> void:
	var colors := [Color(0.98, 0.45, 0.12), Color(0.98, 0.86, 0.25), Color(0.96, 0.95, 0.92)]
	for i in range(count):
		var holder := Node3D.new()
		var mat := _get_mat("koi_%d" % (i % 3), colors[i % 3], 0.35)
		_add_sphere(holder, 0.18, Vector3.ZERO, mat).scale = Vector3(0.7, 0.55, 2.2)
		add_child(holder)
		koi_fish.append({
			"node": holder,
			"center": center,
			"radius": max_radius * (0.45 + 0.45 * (float(i) / maxf(1.0, float(count)))),
			"speed": 0.45 + float(i % 3) * 0.18,
			"phase": float(i) * 1.35,
		})


func _build_south_fountain_plaza() -> void:
	var f := Node3D.new()
	f.name = "SouthFountainPlaza"
	f.position = Vector3(0.0, 0.0, 78.0)
	add_child(f)

	var stone := _get_mat("sandstone", Color(0.86, 0.78, 0.63), 0.78)
	var gold := _get_mat("gold_accent", Color(0.94, 0.75, 0.25), 0.28, 0.72)

	_add_cyl(f, 4.4, 4.8, 0.72, Vector3(0, 0.36, 0), stone, 20)
	var basin := MeshInstance3D.new()
	var bmesh := CylinderMesh.new()
	bmesh.top_radius = 3.85
	bmesh.bottom_radius = 3.85
	bmesh.height = 0.12
	basin.mesh = bmesh
	basin.position = Vector3(0, 0.72, 0)
	basin.material_override = _create_water_material()
	f.add_child(basin)

	_add_cyl(f, 0.65, 0.9, 2.2, Vector3(0, 1.4, 0), stone, 12)
	_add_cyl(f, 1.7, 0.9, 0.45, Vector3(0, 2.3, 0), stone, 14)
	_add_sphere(f, 0.42, Vector3(0, 3.0, 0), gold)
	_add_static_cyl(f, 4.6, 2.4, Vector3(0, 1.2, 0))


func _build_west_sakura_pavilion() -> void:
	var p := Node3D.new()
	p.name = "WestSakuraPavilion"
	p.position = Vector3(-86.0, 0.0, 0.0)
	add_child(p)

	var wood := _get_mat("pav_wood", Color(0.46, 0.20, 0.16), 0.72)
	var stone := _get_mat("sandstone", Color(0.86, 0.78, 0.63), 0.78)
	var roof := _get_mat("pav_roof", Color(0.32, 0.18, 0.22), 0.68)

	_add_cyl(p, 5.4, 5.8, 0.42, Vector3(0, 0.21, 0), stone, 8)
	for i in range(6):
		var a := float(i) * TAU / 6.0
		_add_cyl(p, 0.22, 0.24, 3.8, Vector3(cos(a) * 4.4, 2.2, sin(a) * 4.4), wood, 8)
		_add_static_cyl(p, 0.28, 3.8, Vector3(cos(a) * 4.4, 2.2, sin(a) * 4.4))
	_add_cyl(p, 0.3, 6.2, 2.3, Vector3(0, 5.1, 0), roof, 8)


func _build_east_artisan_bazaar() -> void:
	var stalls := [
		{"pos": Vector3(84.0, 0.0, -10.0), "rot": 0.0, "col": Color(0.86, 0.36, 0.18)},
		{"pos": Vector3(92.0, 0.0, 8.0), "rot": -PI * 0.5, "col": Color(0.14, 0.58, 0.54)},
		{"pos": Vector3(82.0, 0.0, 12.0), "rot": PI, "col": Color(0.86, 0.66, 0.18)},
	]
	for st in stalls:
		_build_market_stall(st["pos"], float(st["rot"]), st["col"])

	_spawn_glb("wooden_cart", Vector3(78.0, 0.0, -4.0), 0.4, 2.1, 0.75)
	_spawn_glb("cow", Vector3(96.0, 0.0, -14.0), -0.9, 1.75, 0.7)
	_spawn_glb("cow", Vector3(102.0, 0.0, -8.0), 0.6, 1.75, 0.7)
	_spawn_glb("cow", Vector3(94.0, 0.0, 18.0), 2.1, 1.75, 0.7)


func _build_wishing_well() -> void:
	var w := Node3D.new()
	w.position = Vector3(-32.0, 0.0, 34.0)
	add_child(w)
	var stone := _get_mat("perim_wall", Color(0.68, 0.63, 0.56), 0.88)
	var wood := _get_mat("fb_wood", Color(0.45, 0.28, 0.15), 0.8)
	var roof := _get_mat("fb_roof", Color(0.64, 0.25, 0.16), 0.78)
	_add_cyl(w, 1.35, 1.45, 1.15, Vector3(0, 0.57, 0), stone, 14)
	_add_cyl(w, 0.12, 0.12, 2.6, Vector3(-1.1, 1.8, 0), wood, 8)
	_add_cyl(w, 0.12, 0.12, 2.6, Vector3(1.1, 1.8, 0), wood, 8)
	_add_prism_roof(w, 3.0, 1.25, 2.4, Vector3(0, 3.0, 0), roof)
	_add_static_cyl(w, 1.5, 2.2, Vector3(0, 1.1, 0))


func _build_knowledge_scroll_case() -> void:
	var root := Node3D.new()
	root.name = "KnowledgeScrollPedestal"
	root.position = Vector3(21.0, 0.0, -20.0)
	add_child(root)

	var stone := _get_mat("sandstone", Color(0.86, 0.78, 0.63), 0.76)
	var gold := _get_mat("gold_accent", Color(0.94, 0.75, 0.25), 0.28, 0.72)
	_add_cyl(root, 0.72, 0.92, 1.15, Vector3(0, 0.575, 0), stone, 12)
	_add_cyl(root, 0.88, 0.88, 0.12, Vector3(0, 1.18, 0), gold, 12)
	_add_static_cyl(root, 0.92, 1.6, Vector3(0, 0.8, 0))

	# Glowing Knowledge Scroll #01 mesh
	scroll_pedestal_scroll = Node3D.new()
	scroll_pedestal_scroll.position = Vector3(0.0, 1.65, 0.0)
	root.add_child(scroll_pedestal_scroll)
	var parchment := _get_mat("scroll_parch", Color(0.99, 0.93, 0.76), 0.35, 0.0, Color(0.98, 0.82, 0.36), 0.85)
	var cyl := _add_cyl(scroll_pedestal_scroll, 0.14, 0.14, 0.86, Vector3.ZERO, parchment, 12)
	cyl.rotation.z = PI * 0.35
	var cap1 := _add_cyl(scroll_pedestal_scroll, 0.17, 0.17, 0.10, Vector3(-0.38, 0.18, 0), gold, 12)
	cap1.rotation.z = PI * 0.35
	var cap2 := _add_cyl(scroll_pedestal_scroll, 0.17, 0.17, 0.10, Vector3(0.38, -0.18, 0), gold, 12)
	cap2.rotation.z = PI * 0.35


func _build_houses() -> void:
	# 24 handcrafted village residences spaced generously for effortless mobile exploration
	var houses := [
		# Inner Landmark Homes
		{"key": "house_minka", "pos": Vector3(-31.0, 0.0, -16.0), "rot": 0.55, "h": 7.6}, # Rishi Ashram
		{"key": "house_modern", "pos": Vector3(26.0, 0.0, -26.0), "rot": -0.65, "h": 7.4}, # Knowledge House
		{"key": "house_old", "pos": Vector3(33.0, 0.0, 10.0), "rot": -1.45, "h": 7.2}, # Apothecary Market
		{"key": "house_tripo", "pos": Vector3(-24.0, 0.0, 18.0), "rot": 0.8, "h": 7.0},
		{"key": "house_minka", "pos": Vector3(24.0, 0.0, 30.0), "rot": -0.9, "h": 7.0},
		{"key": "house_old", "pos": Vector3(-34.0, 0.0, -36.0), "rot": 0.45, "h": 7.2},
		{"key": "house_tripo", "pos": Vector3(36.0, 0.0, -12.0), "rot": -1.55, "h": 6.8},
		{"key": "house_abandoned", "pos": Vector3(-26.0, 0.0, 44.0), "rot": 0.25, "h": 6.8},
		# Outer South Heritage Quarter
		{"key": "house_minka", "pos": Vector3(-24.0, 0.0, 74.0), "rot": 1.35, "h": 7.4},
		{"key": "house_old", "pos": Vector3(24.0, 0.0, 74.0), "rot": -1.35, "h": 7.4},
		{"key": "house_tripo", "pos": Vector3(-42.0, 0.0, 92.0), "rot": 0.55, "h": 7.0},
		{"key": "house_modern", "pos": Vector3(42.0, 0.0, 92.0), "rot": -0.55, "h": 7.2},
		# West Sakura Quarter
		{"key": "house_minka", "pos": Vector3(-68.0, 0.0, -22.0), "rot": 0.4, "h": 7.4},
		{"key": "house_minka", "pos": Vector3(-68.0, 0.0, 24.0), "rot": 2.6, "h": 7.2},
		{"key": "house_old", "pos": Vector3(-94.0, 0.0, -34.0), "rot": 0.75, "h": 6.9},
		{"key": "house_tripo", "pos": Vector3(-96.0, 0.0, 34.0), "rot": 2.35, "h": 7.0},
		# East Artisan & Farmstead Quarter
		{"key": "house_old", "pos": Vector3(66.0, 0.0, -26.0), "rot": -0.45, "h": 7.2},
		{"key": "house_tripo", "pos": Vector3(68.0, 0.0, 26.0), "rot": -2.4, "h": 7.0},
		{"key": "house_abandoned", "pos": Vector3(96.0, 0.0, -34.0), "rot": -0.85, "h": 6.8},
		{"key": "house_modern", "pos": Vector3(98.0, 0.0, 34.0), "rot": -2.25, "h": 7.2},
		# North Sanctuary Quarter
		{"key": "house_minka", "pos": Vector3(-34.0, 0.0, -78.0), "rot": 0.65, "h": 7.3},
		{"key": "house_old", "pos": Vector3(-64.0, 0.0, -86.0), "rot": 0.45, "h": 7.0},
		{"key": "house_modern", "pos": Vector3(64.0, 0.0, -82.0), "rot": -0.65, "h": 7.2},
		{"key": "house_tripo", "pos": Vector3(-28.0, 0.0, -104.0), "rot": 1.1, "h": 6.9},
	]
	for h in houses:
		_spawn_glb(str(h["key"]), h["pos"], float(h["rot"]), float(h["h"]), 0.76, true)


func _build_market_and_props() -> void:
	_build_market_stall(Vector3(26.0, 0.0, 14.0), PI, Color(0.86, 0.34, 0.16))
	_build_market_stall(Vector3(32.0, 0.0, 2.0), -PI * 0.5, Color(0.08, 0.55, 0.52))
	_spawn_glb("wooden_cart", Vector3(19.0, 0.0, 14.0), 0.7, 2.1, 0.75)
	_spawn_glb("wooden_cart", Vector3(-18.0, 0.0, -28.0), -0.5, 2.0, 0.75)
	_spawn_glb("symbol_stone", Vector3(-16.0, 0.0, 10.0), 0.4, 2.4, 0.7)
	_spawn_glb("symbol_stone", Vector3(16.0, 0.0, -10.0), -0.5, 2.4, 0.7)


func _build_market_stall(pos: Vector3, rot_y: float, canopy_col: Color) -> void:
	var s := Node3D.new()
	s.position = pos
	s.rotation.y = rot_y
	add_child(s)
	var wood := _get_mat("fb_wood", Color(0.45, 0.28, 0.15), 0.8)
	var canopy := _get_mat("canopy_" + canopy_col.to_html(false), canopy_col, 0.82)
	_add_box(s, Vector3(3.6, 0.95, 1.5), Vector3(0, 0.48, 0), wood)
	for px in [-1.65, 1.65]:
		for pz in [-0.65, 0.65]:
			_add_cyl(s, 0.07, 0.08, 2.6, Vector3(px, 1.3, pz), wood, 6)
	var roof := _add_box(s, Vector3(4.0, 0.16, 2.2), Vector3(0, 2.68, 0), canopy)
	roof.rotation.x = 0.16
	_add_static_box(s, Vector3(3.7, 2.4, 1.7), Vector3(0, 1.2, 0))


func _build_torana_arches() -> void:
	var arches := [
		{"pos": Vector3(0.0, 0.0, 22.0), "rot": 0.0},
		{"pos": Vector3(0.0, 0.0, -22.0), "rot": 0.0},
		{"pos": Vector3(-22.0, 0.0, 0.0), "rot": PI * 0.5},
		{"pos": Vector3(22.0, 0.0, 0.0), "rot": PI * 0.5},
	]
	var stone := _get_mat("sandstone", Color(0.86, 0.78, 0.63), 0.76)
	var gold := _get_mat("gold_accent", Color(0.94, 0.75, 0.25), 0.28, 0.72)
	for a in arches:
		var t := Node3D.new()
		t.position = a["pos"]
		t.rotation.y = float(a["rot"])
		add_child(t)
		for side in [-4.8, 4.8]:
			_add_box(t, Vector3(0.75, 5.4, 0.75), Vector3(side, 2.7, 0), stone)
			_add_static_box(t, Vector3(0.85, 5.4, 0.85), Vector3(side, 2.7, 0))
		_add_box(t, Vector3(11.4, 0.65, 0.9), Vector3(0, 5.45, 0), stone)
		_add_box(t, Vector3(12.2, 0.26, 1.1), Vector3(0, 5.9, 0), gold)


func _build_lanterns() -> void:
	var spots := [
		Vector3(-6.2, 0.0, 44.0), Vector3(6.2, 0.0, 44.0),
		Vector3(-6.2, 0.0, 28.0), Vector3(6.2, 0.0, 28.0),
		Vector3(-6.2, 0.0, -28.0), Vector3(6.2, 0.0, -28.0),
		Vector3(-6.2, 0.0, -64.0), Vector3(6.2, 0.0, -64.0),
		Vector3(-6.2, 0.0, -96.0), Vector3(6.2, 0.0, -96.0),
		Vector3(-34.0, 0.0, -6.2), Vector3(-34.0, 0.0, 6.2),
		Vector3(34.0, 0.0, -6.2), Vector3(34.0, 0.0, 6.2),
		Vector3(-64.0, 0.0, -6.2), Vector3(-64.0, 0.0, 6.2),
		Vector3(64.0, 0.0, -6.2), Vector3(64.0, 0.0, 6.2),
		Vector3(-14.0, 0.0, 74.0), Vector3(14.0, 0.0, 74.0),
		Vector3(-22.0, 0.0, -14.0), Vector3(18.0, 0.0, -18.0),
		Vector3(-10.0, 0.0, -40.0), Vector3(10.0, 0.0, -40.0),
		Vector3(-8.0, 0.0, -118.0), Vector3(8.0, 0.0, -118.0),
	]
	var post_mat := _get_mat("lantern_post", Color(0.26, 0.22, 0.19), 0.72, 0.25)
	var glow_mat := _get_mat("warm_lamp", Color(1.0, 0.92, 0.68), 0.2, 0.0, Color(1.0, 0.78, 0.35), 2.2)
	for p in spots:
		var l := Node3D.new()
		l.position = p
		add_child(l)
		_add_cyl(l, 0.11, 0.16, 3.5, Vector3(0, 1.75, 0), post_mat, 8)
		_add_box(l, Vector3(0.46, 0.56, 0.46), Vector3(0, 3.68, 0), glow_mat)
		_add_cyl(l, 0.08, 0.46, 0.32, Vector3(0, 4.1, 0), post_mat, 6)


func _build_village_trees() -> void:
	# 46 lush trees placed harmoniously INSIDE the 280m village (no ugly outer forest/pines!)
	var trees := [
		# Central & Inner Groves
		{"k": "tree_pink", "p": Vector3(-16.0, 0.0, -16.0), "h": 7.8},
		{"k": "tree_pink", "p": Vector3(16.0, 0.0, -14.0), "h": 7.5},
		{"k": "tree_aspen", "p": Vector3(-16.0, 0.0, 16.0), "h": 8.4},
		{"k": "tree_emerald", "p": Vector3(16.0, 0.0, 18.0), "h": 8.2},
		{"k": "tree_ancient", "p": Vector3(-38.0, 0.0, -24.0), "h": 9.8},
		{"k": "tree_ancient", "p": Vector3(38.0, 0.0, -34.0), "h": 9.6},
		{"k": "tree_aspen", "p": Vector3(-14.0, 0.0, 36.0), "h": 8.2},
		{"k": "tree_emerald", "p": Vector3(14.0, 0.0, 38.0), "h": 8.4},
		{"k": "tree_pink", "p": Vector3(-28.0, 0.0, -54.0), "h": 7.8},
		{"k": "tree_emerald", "p": Vector3(24.0, 0.0, -54.0), "h": 8.5},
		# West Sakura Botanical Grove
		{"k": "tree_pink", "p": Vector3(-76.0, 0.0, -12.0), "h": 8.4},
		{"k": "tree_pink", "p": Vector3(-76.0, 0.0, 12.0), "h": 8.2},
		{"k": "tree_pink", "p": Vector3(-96.0, 0.0, -12.0), "h": 8.8},
		{"k": "tree_pink", "p": Vector3(-96.0, 0.0, 12.0), "h": 8.6},
		{"k": "tree_pink", "p": Vector3(-86.0, 0.0, -24.0), "h": 8.0},
		{"k": "tree_pink", "p": Vector3(-86.0, 0.0, 24.0), "h": 8.2},
		{"k": "tree_aspen", "p": Vector3(-112.0, 0.0, -26.0), "h": 9.2},
		{"k": "tree_emerald", "p": Vector3(-112.0, 0.0, 26.0), "h": 9.0},
		{"k": "tree_ancient", "p": Vector3(-108.0, 0.0, -74.0), "h": 10.2},
		{"k": "tree_aspen", "p": Vector3(-78.0, 0.0, -64.0), "h": 8.8},
		{"k": "tree_emerald", "p": Vector3(-76.0, 0.0, 64.0), "h": 8.6},
		{"k": "tree_pink", "p": Vector3(-106.0, 0.0, 76.0), "h": 8.4},
		# East Pasture & Bazaar Perimeter
		{"k": "tree_emerald", "p": Vector3(56.0, 0.0, -14.0), "h": 8.6},
		{"k": "tree_aspen", "p": Vector3(56.0, 0.0, 16.0), "h": 8.4},
		{"k": "tree_ancient", "p": Vector3(112.0, 0.0, -20.0), "h": 10.0},
		{"k": "tree_emerald", "p": Vector3(112.0, 0.0, 20.0), "h": 9.2},
		{"k": "tree_aspen", "p": Vector3(84.0, 0.0, -54.0), "h": 8.8},
		{"k": "tree_emerald", "p": Vector3(84.0, 0.0, 56.0), "h": 8.8},
		{"k": "tree_ancient", "p": Vector3(106.0, 0.0, -76.0), "h": 10.0},
		{"k": "tree_aspen", "p": Vector3(106.0, 0.0, 78.0), "h": 9.0},
		# North Mirror Pond & Sanctuary
		{"k": "tree_pink", "p": Vector3(12.0, 0.0, -74.0), "h": 7.8},
		{"k": "tree_pink", "p": Vector3(44.0, 0.0, -74.0), "h": 8.0},
		{"k": "tree_emerald", "p": Vector3(16.0, 0.0, -98.0), "h": 8.6},
		{"k": "tree_aspen", "p": Vector3(42.0, 0.0, -98.0), "h": 8.8},
		{"k": "tree_ancient", "p": Vector3(-18.0, 0.0, -88.0), "h": 9.8},
		{"k": "tree_emerald", "p": Vector3(-52.0, 0.0, -106.0), "h": 8.8},
		{"k": "tree_aspen", "p": Vector3(56.0, 0.0, -108.0), "h": 8.8},
		{"k": "tree_pink", "p": Vector3(-14.0, 0.0, -116.0), "h": 7.8},
		{"k": "tree_pink", "p": Vector3(14.0, 0.0, -116.0), "h": 7.8},
		# South Fountain Gardens
		{"k": "tree_pink", "p": Vector3(-14.0, 0.0, 68.0), "h": 7.6},
		{"k": "tree_pink", "p": Vector3(14.0, 0.0, 68.0), "h": 7.6},
		{"k": "tree_aspen", "p": Vector3(-16.0, 0.0, 92.0), "h": 8.6},
		{"k": "tree_emerald", "p": Vector3(16.0, 0.0, 92.0), "h": 8.6},
		{"k": "tree_ancient", "p": Vector3(-56.0, 0.0, 108.0), "h": 9.8},
		{"k": "tree_ancient", "p": Vector3(56.0, 0.0, 108.0), "h": 9.8},
		{"k": "tree_emerald", "p": Vector3(0.0, 0.0, 112.0), "h": 9.2},
	]
	for i in range(trees.size()):
		var t: Dictionary = trees[i]
		_spawn_glb(str(t["k"]), t["p"], float(i) * 1.15, float(t["h"]), 0.16, false)


# ------------------------------------------------------------------------------
# LIVING NPCS, ANIMATED COW + HAND CART, QUEST BEACON & BIRDS
# ------------------------------------------------------------------------------

func _build_npcs() -> void:
	for idx in range(GameState.NPCS.size()):
		var npc: Dictionary = GameState.NPCS[idx]
		var npc_id := str(npc["id"])
		var pos: Vector3 = npc["pos"]
		var rot_y := float(npc["rot_y"])
		var holder := Node3D.new()
		holder.name = "NPC_" + npc_id
		holder.position = pos
		holder.rotation.y = rot_y
		add_child(holder)

		# Use Knight GLB for Maharaj Rudrasen & Sentinel Veerabhadra, custom sculpted scholars for Rishi & Chandrapal
		if npc_id == "maharaj_rudrasen" or npc_id == "village_guard":
			var packed := _load_glb_scene("npc_knight")
			if packed != null:
				_spawn_glb("npc_knight", Vector3.ZERO, 0.0, 2.05, 0.0, true, holder)
			else:
				_build_stylized_npc(holder, npc["robe"], npc["accent"], npc["skin"], bool(npc["has_beard"]), bool(npc["has_staff"]))
		else:
			_build_stylized_npc(holder, npc["robe"], npc["accent"], npc["skin"], bool(npc["has_beard"]), bool(npc["has_staff"]))

		# Crisp floating 3D Nameplate above NPC head
		var lbl := Label3D.new()
		lbl.text = "%s\n[%s]" % [str(npc["name"]), str(npc["title"])]
		lbl.position = Vector3(0.0, 2.65, 0.0)
		lbl.billboard = BaseMaterial3D.BILLBOARD_ENABLED
		lbl.font_size = 36
		lbl.outline_size = 10
		lbl.modulate = Color(1.0, 0.94, 0.72)
		lbl.pixel_size = 0.0085
		holder.add_child(lbl)

		_add_static_cyl(holder, 0.55, 2.0, Vector3(0, 1.0, 0))
		npc_nodes[npc_id] = {
			"root": holder,
			"pos": pos,
			"base_y": pos.y,
			"phase": float(idx) * 1.4,
		}


func _build_stylized_npc(host: Node3D, robe_col: Color, accent_col: Color, skin_col: Color, has_beard: bool, has_staff: bool) -> void:
	var robe := _get_mat("npc_robe_" + robe_col.to_html(false), robe_col, 0.78)
	var accent := _get_mat("npc_acc_" + accent_col.to_html(false), accent_col, 0.45, 0.25)
	var skin := _get_mat("npc_skin_" + skin_col.to_html(false), skin_col, 0.65)
	_add_cyl(host, 0.28, 0.46, 1.25, Vector3(0, 0.625, 0), robe, 12)
	_add_box(host, Vector3(0.62, 0.52, 0.34), Vector3(0, 1.38, 0), robe)
	_add_box(host, Vector3(0.66, 0.14, 0.38), Vector3(0, 1.45, 0), accent)
	_add_sphere(host, 0.22, Vector3(0, 1.84, 0), skin)
	_add_cyl(host, 0.16, 0.23, 0.22, Vector3(0, 2.04, 0), accent, 10)
	if has_beard:
		_add_cyl(host, 0.04, 0.14, 0.28, Vector3(0, 1.66, 0.14), _get_mat("white_beard", Color(0.92, 0.92, 0.94)), 8)
	if has_staff:
		_add_cyl(host, 0.035, 0.04, 2.15, Vector3(0.42, 1.08, 0.14), _get_mat("gold_staff", Color(0.88, 0.68, 0.22), 0.3, 0.7), 8)
		_add_sphere(host, 0.11, Vector3(0.42, 2.2, 0.14), _get_mat("warm_lamp", Color(1.0, 0.92, 0.68), 0.2, 0.0, Color(1.0, 0.78, 0.35), 2.0))


func _build_living_cow_and_cart() -> void:
	cart_rig = Node3D.new()
	cart_rig.name = "LivingCowAndCart"
	cart_rig.position = cart_waypoints[0]
	add_child(cart_rig)
	_spawn_glb("cow", Vector3(0.0, 0.0, 1.7), 0.0, 1.72, 0.0, true, cart_rig)
	_spawn_glb("hand_cart", Vector3(0.0, 0.0, -1.2), 0.0, 1.65, 0.0, true, cart_rig)


func _update_cow_cart(delta: float) -> void:
	if cart_rig == null or cart_waypoints.size() < 2:
		return
	# Politely yield if player is walking directly in front of the cow cart
	if player_ref != null and cart_rig.global_position.distance_to(player_ref.global_position) < 4.5:
		return

	var seg_count := cart_waypoints.size()
	var idx := int(floor(cart_progress)) % seg_count
	var next_idx := (idx + 1) % seg_count
	var a := cart_waypoints[idx]
	var b := cart_waypoints[next_idx]
	var seg_len := maxf(1.0, a.distance_to(b))
	var frac := cart_progress - floor(cart_progress)
	cart_progress += (2.8 * delta) / seg_len
	if cart_progress >= float(seg_count):
		cart_progress -= float(seg_count)

	cart_rig.position = a.lerp(b, frac)
	var dir := (b - a).normalized()
	if dir.length_squared() > 0.001:
		var target_yaw := atan2(dir.x, dir.z)
		cart_rig.rotation.y = lerp_angle(cart_rig.rotation.y, target_yaw, delta * 5.0)


func _build_quest_beacon() -> void:
	quest_beacon = Node3D.new()
	quest_beacon.name = "QuestBeacon"
	add_child(quest_beacon)

	# Translucent golden vertical light shaft visible across the 280m village
	var beam := MeshInstance3D.new()
	var cyl := CylinderMesh.new()
	cyl.top_radius = 0.25
	cyl.bottom_radius = 0.95
	cyl.height = 24.0
	cyl.radial_segments = 16
	beam.mesh = cyl
	beam.position = Vector3(0.0, 12.0, 0.0)
	beam.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var bmat := StandardMaterial3D.new()
	bmat.albedo_color = Color(1.0, 0.84, 0.26, 0.24)
	bmat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	bmat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	bmat.emission_enabled = true
	bmat.emission = Color(1.0, 0.80, 0.22)
	bmat.emission_energy_multiplier = 1.6
	beam.material_override = bmat
	quest_beacon.add_child(beam)

	# Glowing ground ring
	quest_beacon_ring = MeshInstance3D.new()
	var torus := TorusMesh.new()
	torus.inner_radius = 1.65
	torus.outer_radius = 2.05
	quest_beacon_ring.mesh = torus
	quest_beacon_ring.position = Vector3(0.0, 0.14, 0.0)
	quest_beacon_ring.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var rmat := StandardMaterial3D.new()
	rmat.albedo_color = Color(1.0, 0.86, 0.28)
	rmat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	quest_beacon_ring.material_override = rmat
	quest_beacon.add_child(quest_beacon_ring)


func _build_soaring_birds() -> void:
	var bmat := _get_mat("bird_mat", Color(0.98, 0.98, 0.99), 0.7)
	for i in range(6):
		var bird := Node3D.new()
		var left_w := _add_box(bird, Vector3(0.85, 0.06, 0.28), Vector3(-0.42, 0, 0), bmat)
		left_w.rotation.z = 0.22
		var right_w := _add_box(bird, Vector3(0.85, 0.06, 0.28), Vector3(0.42, 0, 0), bmat)
		right_w.rotation.z = -0.22
		add_child(bird)
		birds.append({
			"node": bird,
			"cx": float((i - 2) * 18),
			"cz": float((i % 3 - 1) * 24),
			"radius": 28.0 + float(i) * 7.0,
			"alt": 26.0 + float(i % 3) * 5.0,
			"speed": 0.22 + float(i % 2) * 0.09,
			"phase": float(i) * 1.1,
		})


# ------------------------------------------------------------------------------
# PRIMITIVE GEOMETRY & COLLIDER HELPERS
# ------------------------------------------------------------------------------

func _add_box(parent_n: Node3D, sz: Vector3, pos: Vector3, mat: Material) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var m := BoxMesh.new()
	m.size = sz
	mi.mesh = m
	mi.position = pos
	mi.material_override = mat
	parent_n.add_child(mi)
	return mi


func _add_cyl(parent_n: Node3D, top_r: float, bot_r: float, h: float, pos: Vector3, mat: Material, segs: int = 12) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var m := CylinderMesh.new()
	m.top_radius = top_r
	m.bottom_radius = bot_r
	m.height = h
	m.radial_segments = segs
	mi.mesh = m
	mi.position = pos
	mi.material_override = mat
	parent_n.add_child(mi)
	return mi


func _add_sphere(parent_n: Node3D, r: float, pos: Vector3, mat: Material) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var m := SphereMesh.new()
	m.radius = r
	m.height = r * 2.0
	m.radial_segments = 12
	m.rings = 8
	mi.mesh = m
	mi.position = pos
	mi.material_override = mat
	parent_n.add_child(mi)
	return mi


func _add_prism_roof(parent_n: Node3D, w: float, h: float, d: float, pos: Vector3, mat: Material) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var m := PrismMesh.new()
	m.size = Vector3(w, h, d)
	mi.mesh = m
	mi.position = pos + Vector3(0.0, h * 0.5, 0.0)
	mi.material_override = mat
	parent_n.add_child(mi)
	return mi


func _add_static_box(parent_n: Node3D, sz: Vector3, pos: Vector3) -> void:
	var sb := StaticBody3D.new()
	sb.position = pos
	var cs := CollisionShape3D.new()
	var bx := BoxShape3D.new()
	bx.size = sz
	cs.shape = bx
	sb.add_child(cs)
	parent_n.add_child(sb)


func _add_static_cyl(parent_n: Node3D, radius: float, h: float, pos: Vector3) -> void:
	var sb := StaticBody3D.new()
	sb.position = pos
	var cs := CollisionShape3D.new()
	var cy := CylinderShape3D.new()
	cy.radius = radius
	cy.height = h
	cs.shape = cy
	sb.add_child(cs)
	parent_n.add_child(sb)
