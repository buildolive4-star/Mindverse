extends CharacterBody3D

## MindVerse Aryaveer 3D Third-Person Character Controller (Godot 4.3)
## Supports virtual mobile joystick, right-thumb camera orbit, 2-finger pinch zoom,
## keyboard WASD/Arrow + mouse orbit fallback, smooth Mixamo/GLB skeletal animation,
## and crisp stylized fallback avatar if hero.glb is absent.

const WALK_SPEED := 7.8
const RUN_SPEED := 13.5
const JUMP_VELOCITY := 7.8
const GRAVITY := 22.0
const VILLAGE_LIMIT := 127.8

var joy_input: Vector2 = Vector2.ZERO
var is_running: bool = false
var controls_locked: bool = false

var camera_yaw: float = 0.0
var camera_pitch: float = -0.32
var camera_distance: float = 7.4
const MIN_CAM_DIST := 4.2
const MAX_CAM_DIST := 13.5

var _visual_pivot: Node3D
var _camera_pivot: Node3D
var _spring_arm: SpringArm3D
var _camera: Camera3D
var _anim_player: AnimationPlayer = null
var _hero_model: Node3D = null
var _fallback_limbs: Dictionary = {}
var _walk_cycle: float = 0.0
var _right_mouse_dragging: bool = false


func _ready() -> void:
	_setup_collider()
	_setup_hero_visual()
	_setup_camera()
	position = GameState.player_pos
	camera_yaw = GameState.player_yaw
	if _visual_pivot != null:
		_visual_pivot.rotation.y = camera_yaw + PI


func _setup_collider() -> void:
	var cs := CollisionShape3D.new()
	var cap := CapsuleShape3D.new()
	cap.radius = 0.38
	cap.height = 1.75
	cs.shape = cap
	cs.position = Vector3(0.0, 0.875, 0.0)
	add_child(cs)


func _setup_hero_visual() -> void:
	_visual_pivot = Node3D.new()
	_visual_pivot.name = "VisualPivot"
	add_child(_visual_pivot)

	var path := "res://assets/models/hero.glb"
	if ResourceLoader.exists(path):
		var packed := ResourceLoader.load(path)
		if packed is PackedScene:
			var inst := (packed as PackedScene).instantiate() as Node3D
			if inst != null:
				_visual_pivot.add_child(inst)
				var aabb := _compute_aabb(inst)
				var h := maxf(0.1, aabb.size.y)
				var s := 1.82 / h
				inst.scale = Vector3(s, s, s)
				var cx := (aabb.position.x + aabb.end.x) * 0.5 * s
				var cz := (aabb.position.z + aabb.end.z) * 0.5 * s
				inst.position = Vector3(-cx, -aabb.position.y * s, -cz)
				_hero_model = inst
				_anim_player = _find_anim_player(inst)
				return

	# Clean stylized Aryaveer scholar fallback mesh
	_build_fallback_hero()


func _build_fallback_hero() -> void:
	var tunic := _make_mat(Color(0.11, 0.36, 0.62), 0.72)
	var sash := _make_mat(Color(0.95, 0.72, 0.22), 0.45, 0.25)
	var pants := _make_mat(Color(0.18, 0.22, 0.29), 0.85)
	var skin := _make_mat(Color(0.86, 0.66, 0.52), 0.65)
	var hair := _make_mat(Color(0.12, 0.10, 0.11), 0.75)

	var body := Node3D.new()
	_visual_pivot.add_child(body)
	_hero_model = body

	# Legs
	var leg_l := _make_limb(body, Vector3(-0.14, 0.72, 0.0), Vector3(0.18, 0.72, 0.18), pants)
	var leg_r := _make_limb(body, Vector3(0.14, 0.72, 0.0), Vector3(0.18, 0.72, 0.18), pants)
	# Torso + Sash
	_add_box_mesh(body, Vector3(0.50, 0.62, 0.28), Vector3(0.0, 1.05, 0.0), tunic)
	_add_box_mesh(body, Vector3(0.54, 0.12, 0.31), Vector3(0.0, 0.82, 0.0), sash)
	# Arms
	var arm_l := _make_limb(body, Vector3(-0.34, 1.32, 0.0), Vector3(0.14, 0.58, 0.14), tunic)
	var arm_r := _make_limb(body, Vector3(0.34, 1.32, 0.0), Vector3(0.14, 0.58, 0.14), tunic)
	# Head + Hair
	var head := MeshInstance3D.new()
	var sp := SphereMesh.new()
	sp.radius = 0.20
	sp.height = 0.40
	head.mesh = sp
	head.position = Vector3(0.0, 1.56, 0.0)
	head.material_override = skin
	body.add_child(head)

	var cap := MeshInstance3D.new()
	var sp2 := SphereMesh.new()
	sp2.radius = 0.21
	sp2.height = 0.26
	cap.mesh = sp2
	cap.position = Vector3(0.0, 1.64, -0.02)
	cap.material_override = hair
	body.add_child(cap)

	_fallback_limbs = {
		"leg_l": leg_l,
		"leg_r": leg_r,
		"arm_l": arm_l,
		"arm_r": arm_r,
	}


func _setup_camera() -> void:
	_camera_pivot = Node3D.new()
	_camera_pivot.name = "CameraPivot"
	_camera_pivot.position = Vector3(0.0, 1.65, 0.0)
	add_child(_camera_pivot)

	_spring_arm = SpringArm3D.new()
	_spring_arm.spring_length = camera_distance
	_spring_arm.collision_mask = 1
	_spring_arm.margin = 0.35
	_camera_pivot.add_child(_spring_arm)

	_camera = Camera3D.new()
	_camera.fov = 56.0
	_camera.near = 0.15
	_camera.far = 420.0
	_camera.current = true
	_spring_arm.add_child(_camera)


func _unhandled_input(event: InputEvent) -> void:
	if controls_locked:
		return
	if event is InputEventMouseButton:
		var mb := event as InputEventMouseButton
		if mb.button_index == MOUSE_BUTTON_RIGHT:
			_right_mouse_dragging = mb.pressed
		elif mb.button_index == MOUSE_BUTTON_WHEEL_UP and mb.pressed:
			zoom_camera(-0.7)
		elif mb.button_index == MOUSE_BUTTON_WHEEL_DOWN and mb.pressed:
			zoom_camera(0.7)
	elif event is InputEventMouseMotion and _right_mouse_dragging:
		var mm := event as InputEventMouseMotion
		rotate_camera(mm.relative.x, mm.relative.y)


func rotate_camera(delta_x: float, delta_y: float) -> void:
	camera_yaw -= delta_x * 0.0055
	camera_pitch = clampf(camera_pitch - delta_y * 0.0042, -0.92, 0.28)


func zoom_camera(delta_dist: float) -> void:
	camera_distance = clampf(camera_distance + delta_dist, MIN_CAM_DIST, MAX_CAM_DIST)


func request_jump() -> void:
	if controls_locked:
		return
	if is_on_floor():
		velocity.y = JUMP_VELOCITY
		GameState.play_jump()


func toggle_run() -> void:
	is_running = not is_running
	GameState.play_click()


func teleport_to(target_pos: Vector3, yaw: float = PI) -> void:
	global_position = Vector3(target_pos.x, maxf(0.25, target_pos.y), target_pos.z)
	velocity = Vector3.ZERO
	camera_yaw = yaw
	if _visual_pivot != null:
		_visual_pivot.rotation.y = yaw + PI
	GameState.player_pos = global_position
	GameState.player_yaw = camera_yaw


func _physics_process(delta: float) -> void:
	# Smooth camera rig orientation
	if _camera_pivot != null:
		_camera_pivot.rotation.y = lerp_angle(_camera_pivot.rotation.y, camera_yaw, minf(1.0, delta * 14.0))
		_camera_pivot.rotation.x = lerpf(_camera_pivot.rotation.x, camera_pitch, minf(1.0, delta * 14.0))
	if _spring_arm != null:
		_spring_arm.spring_length = lerpf(_spring_arm.spring_length, camera_distance, minf(1.0, delta * 10.0))

	if controls_locked:
		velocity.x = lerpf(velocity.x, 0.0, delta * 12.0)
		velocity.z = lerpf(velocity.z, 0.0, delta * 12.0)
		if not is_on_floor():
			velocity.y -= GRAVITY * delta
		move_and_slide()
		_animate_hero(delta, 0.0)
		return

	# Combine mobile virtual joystick + keyboard WASD/Arrow keys
	var move_2d := joy_input
	var kb_x := 0.0
	var kb_y := 0.0
	if Input.is_key_pressed(KEY_A) or Input.is_key_pressed(KEY_LEFT):
		kb_x -= 1.0
	if Input.is_key_pressed(KEY_D) or Input.is_key_pressed(KEY_RIGHT):
		kb_x += 1.0
	if Input.is_key_pressed(KEY_W) or Input.is_key_pressed(KEY_UP):
		kb_y -= 1.0
	if Input.is_key_pressed(KEY_S) or Input.is_key_pressed(KEY_DOWN):
		kb_y += 1.0
	if absf(kb_x) > 0.01 or absf(kb_y) > 0.01:
		move_2d = Vector2(kb_x, kb_y).normalized()

	if Input.is_key_pressed(KEY_SPACE) and is_on_floor():
		request_jump()

	var sprint_now := is_running or Input.is_key_pressed(KEY_SHIFT)
	var target_speed := RUN_SPEED if sprint_now else WALK_SPEED

	# Camera-relative planar movement direction
	var cam_basis := Basis(Vector3.UP, camera_yaw)
	var forward := -cam_basis.z
	var right := cam_basis.x
	var wish_dir := (right * move_2d.x + forward * (-move_2d.y))
	var input_mag := minf(1.0, wish_dir.length())
	if input_mag > 0.05:
		wish_dir = wish_dir.normalized()
		var desired_vel := wish_dir * (target_speed * input_mag)
		velocity.x = lerpf(velocity.x, desired_vel.x, minf(1.0, delta * 14.0))
		velocity.z = lerpf(velocity.z, desired_vel.z, minf(1.0, delta * 14.0))
		var target_face := atan2(wish_dir.x, wish_dir.z)
		if _visual_pivot != null:
			_visual_pivot.rotation.y = lerp_angle(_visual_pivot.rotation.y, target_face, minf(1.0, delta * 12.0))
	else:
		velocity.x = lerpf(velocity.x, 0.0, minf(1.0, delta * 14.0))
		velocity.z = lerpf(velocity.z, 0.0, minf(1.0, delta * 14.0))

	if not is_on_floor():
		velocity.y -= GRAVITY * delta
	else:
		if velocity.y < 0.0:
			velocity.y = 0.0

	move_and_slide()

	# Keep inside the 280m village sanctuary cleanly
	position.x = clampf(position.x, -VILLAGE_LIMIT, VILLAGE_LIMIT)
	position.z = clampf(position.z, -VILLAGE_LIMIT, VILLAGE_LIMIT)
	if position.y < -2.0:
		position.y = 0.4
		velocity.y = 0.0

	var planar_speed := Vector2(velocity.x, velocity.z).length()
	_animate_hero(delta, planar_speed)


func _animate_hero(delta: float, planar_speed: float) -> void:
	if _anim_player != null:
		var anim_list := _anim_player.get_animation_list()
		if anim_list.size() > 0:
			var want := ""
			if not is_on_floor():
				want = _pick_anim(anim_list, ["jump", "fall", "air"])
			elif planar_speed > 9.0:
				want = _pick_anim(anim_list, ["run", "sprint", "walk"])
			elif planar_speed > 0.45:
				want = _pick_anim(anim_list, ["walk", "run"])
			else:
				want = _pick_anim(anim_list, ["idle", "stand", "breath"])
			if want != "" and _anim_player.current_animation != want:
				_anim_player.play(want, 0.16)
			if planar_speed > 0.45:
				_anim_player.speed_scale = clampf(planar_speed / 6.5, 0.75, 1.85)
			else:
				_anim_player.speed_scale = 1.0

	# Subtle organic bounce & limb swing (enhances both GLB without clips and fallback hero)
	if planar_speed > 0.35:
		_walk_cycle += delta * (7.2 if planar_speed < 9.5 else 11.2)
		var swing := sin(_walk_cycle) * (0.55 if planar_speed < 9.5 else 0.82)
		if _fallback_limbs.has("leg_l"):
			(_fallback_limbs["leg_l"] as Node3D).rotation.x = swing
			(_fallback_limbs["leg_r"] as Node3D).rotation.x = -swing
			(_fallback_limbs["arm_l"] as Node3D).rotation.x = -swing * 0.8
			(_fallback_limbs["arm_r"] as Node3D).rotation.x = swing * 0.8
		if _hero_model != null and _anim_player == null:
			_hero_model.position.y = absf(sin(_walk_cycle)) * 0.08
	else:
		_walk_cycle += delta * 2.2
		if _fallback_limbs.has("leg_l"):
			(_fallback_limbs["leg_l"] as Node3D).rotation.x = lerpf((_fallback_limbs["leg_l"] as Node3D).rotation.x, 0.0, delta * 10.0)
			(_fallback_limbs["leg_r"] as Node3D).rotation.x = lerpf((_fallback_limbs["leg_r"] as Node3D).rotation.x, 0.0, delta * 10.0)
			(_fallback_limbs["arm_l"] as Node3D).rotation.x = lerpf((_fallback_limbs["arm_l"] as Node3D).rotation.x, 0.0, delta * 10.0)
			(_fallback_limbs["arm_r"] as Node3D).rotation.x = lerpf((_fallback_limbs["arm_r"] as Node3D).rotation.x, 0.0, delta * 10.0)


func _pick_anim(names: PackedStringArray, keywords: Array[String]) -> String:
	for kw in keywords:
		for n in names:
			if n.to_lower().contains(kw):
				return n
	return names[0] if names.size() > 0 else ""


func _find_anim_player(node: Node) -> AnimationPlayer:
	if node is AnimationPlayer:
		return node as AnimationPlayer
	for c in node.get_children():
		var found := _find_anim_player(c)
		if found != null:
			return found
	return null


func _compute_aabb(node: Node3D) -> AABB:
	var out := AABB()
	var has := false
	var stack: Array[Node] = [node]
	while not stack.is_empty():
		var cur: Node = stack.pop_back()
		if cur is MeshInstance3D:
			var mi := cur as MeshInstance3D
			if mi.mesh != null:
				var ab := mi.mesh.get_aabb()
				var xf := Transform3D.IDENTITY
				var p: Node = mi
				while p != null and p != node:
					if p is Node3D:
						xf = (p as Node3D).transform * xf
					p = p.get_parent()
				for pt in [
					xf * ab.position,
					xf * ab.end,
					xf * Vector3(ab.position.x, ab.end.y, ab.position.z),
					xf * Vector3(ab.end.x, ab.position.y, ab.end.z),
				]:
					if not has:
						out = AABB(pt, Vector3.ZERO)
						has = true
					else:
						out = out.expand(pt)
		for child in cur.get_children():
			stack.append(child)
	return out if has else AABB(Vector3(-0.3, 0.0, -0.3), Vector3(0.6, 1.8, 0.6))


func _make_mat(col: Color, rough: float = 0.75, metal: float = 0.0) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = col
	m.roughness = rough
	m.metallic = metal
	return m


func _make_limb(parent_n: Node3D, pivot_pos: Vector3, sz: Vector3, mat: Material) -> Node3D:
	var piv := Node3D.new()
	piv.position = pivot_pos
	parent_n.add_child(piv)
	_add_box_mesh(piv, sz, Vector3(0.0, -sz.y * 0.5, 0.0), mat)
	return piv


func _add_box_mesh(parent_n: Node3D, sz: Vector3, pos: Vector3, mat: Material) -> void:
	var mi := MeshInstance3D.new()
	var bx := BoxMesh.new()
	bx.size = sz
	mi.mesh = bx
	mi.position = pos
	mi.material_override = mat
	parent_n.add_child(mi)
