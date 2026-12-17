export const PYTHON_SHOOTER_CODE = `"""
Tactical 3D FPS (Ursina Engine) — CS2 Механіка та 3 Авторські Карти
Карти (перемикання F1 / F2 / F3):
  [F1] Sandstone Yard  — Сонячна пустельна фортеця (Мід з воротами, рампа A, колонада B)
  [F2] Nordic Reactor  — Арктичний промисловий комплекс (Місток Мід, турбінний цех A, контейнери B)
  [F3] Crimson Bazaar  — Вечірній квартал (Площа з кіоском, тераса A, арки B)

Вкладки зброї та механіки CS2:
  [1] Снайперка AW-9 (приціл ПКМ, затворна анімація)
  [2] Пістолет P-226 (напівавтомат, відкат затвора, перезарядка R)
  [3] Ніж (найвища швидкість бігу, помах ЛКМ, сильний випад ПКМ)
  [4] Бомба C4 (закладка на Пленті A або B затисканням E або ЛКМ)
  [5] Гранати: [G] Осколкова HE · [Q] Димова · [F] Сліпова (білий екран)
  [B] Закупівля броні/гранат · [C] Присід

Встановлення та запуск:
  pip install ursina
  python sandstone_fps.py
"""

from ursina import *
from ursina.prefabs.first_person_controller import FirstPersonController
from ursina.shaders import basic_lighting_shader, unlit_shader
import random
import math


def rgb(r, g, b, a=255):
    return Color(r / 255.0, g / 255.0, b / 255.0, a / 255.0)


app = Ursina(title='Tactical 3D FPS — CS2 Edition', borderless=False)
window.fps_counter.enabled = False
window.entity_counter.enabled = False
window.collider_counter.enabled = False
window.exit_button.visible = False

AMBER = rgb(245, 158, 11)
GOLD = rgb(245, 194, 66)
HUD_BG = rgb(16, 17, 22, 218)

# --- Стан матчу CS2 ---
current_map_id = 'sandstone'
current_slot = 1
is_scoped = False
is_reloading = False
shots_cooldown = 0.0
sway_x = 0.0
sway_y = 0.0
bob_time = 0.0
last_yaw = 0.0
last_pitch = 0.0
camera_shake = 0.0
flash_alpha = 0.0

hp = 100
armor = 100
money = 1600
grenade_stock = {'he': 1, 'smoke': 1, 'flash': 1}
selected_grenade = 'he'
round_num = 1
t_score = 0
ct_score = 0
round_time = 105.0
bomb_planted = False
bomb_timer = 40.0
planted_site_pos = None
plant_hold = 0.0
round_over = False

ammo = {
    1: {'mag': 5, 'max_mag': 5, 'reserve': 25},
    2: {'mag': 12, 'max_mag': 12, 'reserve': 48},
    3: {'mag': 0, 'max_mag': 0, 'reserve': 0},
    4: {'mag': 0, 'max_mag': 0, 'reserve': 0},
    5: {'mag': 0, 'max_mag': 0, 'reserve': 0},
}

WEAPON_STATS = {
    1: {'name': 'Снайперка AW-9', 'damage': 105, 'cooldown': 1.15, 'speed': 6.8, 'range': 160},
    2: {'name': 'Пістолет P-226', 'damage': 34, 'cooldown': 0.20, 'speed': 8.1, 'range': 95},
    3: {'name': 'Тактичний ніж', 'damage': 55, 'cooldown': 0.42, 'speed': 10.4, 'range': 3.4},
    4: {'name': 'Бомба C4', 'damage': 0, 'cooldown': 0.4, 'speed': 9.2, 'range': 2.0},
    5: {'name': 'Гранати', 'damage': 0, 'cooldown': 0.5, 'speed': 9.2, 'range': 2.0},
}

# --- Освітлення та небо (збалансовані, без засвіту) ---
window.color = rgb(168, 200, 228)
sun = DirectionalLight(y=28, z=16, color=rgb(215, 208, 195), shadows=False)
sun.look_at(Vec3(1, -1.4, -0.8))
ambient = AmbientLight(color=rgb(115, 120, 130))

# --- Гравець ---
player = FirstPersonController(
    position=(0, 1.5, -25),
    speed=WEAPON_STATS[1]['speed'],
    jump_height=1.6,
    mouse_sensitivity=Vec2(45, 45),
)
player.cursor.visible = False
last_yaw = player.rotation_y
last_pitch = player.camera_pivot.rotation_x

# --- Контейнер карти ---
map_entities = []
vfx_entities = []
site_zones = {'A': Vec3(22, 1.4, 16), 'B': Vec3(-22, 1.1, 16)}
c4_entity = Entity(model='cube', scale=(0.35, 0.14, 0.24), color=rgb(220, 38, 38), enabled=False)


def add_block(pos, scale, col, tex='brick'):
    ent = Entity(
        model='cube',
        position=pos,
        scale=scale,
        color=col,
        texture=tex,
        texture_scale=(max(1, scale[0] / 2), max(1, scale[1] / 2)),
        collider='box',
        shader=basic_lighting_shader,
    )
    map_entities.append(ent)
    return ent


def clear_map():
    for e in map_entities:
        destroy(e)
    map_entities.clear()


def build_map(map_id: str):
    global current_map_id, site_zones
    clear_map()
    current_map_id = map_id

    if map_id == 'sandstone':
        sky_col = rgb(168, 200, 228)
        floor_col, wall_col, accent_col = rgb(206, 180, 138), rgb(186, 154, 112), rgb(172, 108, 76)
        crate_a, crate_b = rgb(156, 106, 60), rgb(64, 82, 68)
        site_zones = {'A': Vec3(22, 1.4, 16), 'B': Vec3(-22, 1.1, 16)}
        bot_spawns = [(0, 0, 16), (22, 1.5, 14), (-22, 1.2, 14), (0, 1.0, 28), (26, 0, -4)]
    elif map_id == 'reactor':
        sky_col = rgb(146, 172, 194)
        floor_col, wall_col, accent_col = rgb(94, 104, 114), rgb(132, 144, 156), rgb(44, 86, 120)
        crate_a, crate_b = rgb(52, 84, 114), rgb(66, 74, 82)
        site_zones = {'A': Vec3(23, 1.6, 18), 'B': Vec3(-24, 1.0, 17)}
        bot_spawns = [(0, 2.0, 0), (22, 1.6, 18), (-24, 1.0, 17), (0, 1.2, 30), (25, 0, -10)]
    else:  # bazaar
        sky_col = rgb(214, 156, 122)
        floor_col, wall_col, accent_col = rgb(152, 126, 106), rgb(186, 104, 82), rgb(156, 76, 56)
        crate_a, crate_b = rgb(142, 92, 52), rgb(88, 52, 46)
        site_zones = {'A': Vec3(23, 1.5, 17), 'B': Vec3(-23, 0.8, 17)}
        bot_spawns = [(0, 0, 12), (23, 1.5, 17), (-23, 0.8, 17), (0, 0, 22), (24, 0, -8)]

    window.color = sky_col

    ground = Entity(model='plane', scale=(90, 1, 90), texture='white_cube', texture_scale=(45, 45), color=floor_col, collider='box', shader=basic_lighting_shader)
    map_entities.append(ground)

    # Периметр
    add_block((0, 3.8, 37), (76, 7.6, 2), wall_col)
    add_block((0, 3.8, -37), (76, 7.6, 2), wall_col)
    add_block((37, 3.8, 0), (2, 7.6, 76), wall_col)
    add_block((-37, 3.8, 0), (2, 7.6, 76), wall_col)

    if map_id == 'sandstone':
        add_block((-10, 3, 2), (10, 6, 2), accent_col)
        add_block((10, 3, 2), (10, 6, 2), accent_col)
        add_block((0, 5.2, 2), (10, 1.8, 2), accent_col)
        add_block((2.5, 1.7, 2), (2.4, 3.4, 0.5), crate_b, 'white_cube')
        add_block((22, 0.7, 16), (18, 1.4, 18), rgb(135, 128, 118), 'white_cube')
        map_entities.append(Entity(model='cube', position=(11.5, 0.7, 16), scale=(4.6, 0.35, 5), rotation=(0, 0, -18), color=rgb(135, 128, 118), collider='box', shader=basic_lighting_shader))
        add_block((24, 2.2, 18), (2.4, 1.6, 2.4), crate_a, 'white_cube')
        add_block((-22, 0.55, 16), (18, 1.1, 20), rgb(135, 128, 118), 'white_cube')
        add_block((-24, 1.9, 14), (2.5, 1.6, 2.5), crate_a, 'white_cube')
        add_block((-5, 1.0, -11), (2.2, 2.0, 2.2), crate_a, 'white_cube')
        add_block((6, 1.0, -10), (2.6, 1.8, 2.0), crate_b, 'white_cube')
        add_block((9, 0.9, -4), (1.1, 1.8, 1.1), rgb(185, 52, 42), 'white_cube')
    elif map_id == 'reactor':
        add_block((0, 1.0, 0), (12, 2.0, 12), rgb(118, 126, 134), 'white_cube')
        map_entities.append(Entity(model='cube', position=(-8, 1.0, 0), scale=(4.8, 0.35, 5), rotation=(0, 0, 22), color=rgb(118, 126, 134), collider='box', shader=basic_lighting_shader))
        map_entities.append(Entity(model='cube', position=(8, 1.0, 0), scale=(4.8, 0.35, 5), rotation=(0, 0, -22), color=rgb(118, 126, 134), collider='box', shader=basic_lighting_shader))
        add_block((23, 0.8, 18), (20, 1.6, 20), rgb(82, 90, 98), 'white_cube')
        add_block((24, 2.9, 14), (6.0, 2.6, 2.8), accent_col, 'white_cube')
        add_block((-24, 0.5, 17), (20, 1.0, 22), rgb(82, 90, 98), 'white_cube')
        add_block((-23, 2.3, 12), (2.8, 2.6, 6.2), accent_col, 'white_cube')
        add_block((0, 1.3, -18), (10, 2.6, 2.2), wall_col)
    else:  # bazaar
        add_block((0, 0.9, 2), (5.2, 1.8, 5.2), accent_col)
        add_block((-11, 2.8, -8), (2.4, 5.6, 14), wall_col)
        add_block((11, 2.8, -8), (2.4, 5.6, 14), wall_col)
        add_block((23, 0.75, 17), (18, 1.5, 18), rgb(118, 110, 104), 'white_cube')
        add_block((22, 2.3, 14), (2.4, 1.6, 2.4), crate_a, 'white_cube')
        add_block((-23, 0.4, 17), (18, 0.8, 18), rgb(118, 110, 104), 'white_cube')
        add_block((-22, 1.6, 15), (2.4, 1.6, 2.4), crate_b, 'white_cube')

    for b in bots:
        destroy(b)
    bots.clear()
    for pos in bot_spawns:
        bots.append(TargetBot(pos))


# --- Руки та зброя у руках камери (5 слотів) ---
weapon_holder = Entity(parent=camera, position=(0.28, -0.20, 0.72))

# Тактичні рукави та рукавиці
arms_group = Entity(parent=weapon_holder)
Entity(parent=arms_group, model='cube', position=(0.12, -0.15, -0.22), rotation=(16, -12, 8), scale=(0.085, 0.085, 0.42), color=rgb(54, 58, 66), shader=unlit_shader)
Entity(parent=arms_group, model='cube', position=(0.03, -0.09, -0.04), rotation=(8, -6, 4), scale=(0.075, 0.072, 0.14), color=rgb(32, 34, 38), shader=unlit_shader)
Entity(parent=arms_group, model='cube', position=(-0.22, -0.16, -0.08), rotation=(12, 28, -10), scale=(0.08, 0.08, 0.36), color=rgb(54, 58, 66), shader=unlit_shader)
Entity(parent=arms_group, model='cube', position=(-0.09, -0.09, 0.10), rotation=(6, 18, -6), scale=(0.072, 0.07, 0.13), color=rgb(32, 34, 38), shader=unlit_shader)

sniper_model = Entity(parent=weapon_holder, enabled=True)
Entity(parent=sniper_model, model='cube', scale=(0.076, 0.105, 0.62), color=rgb(36, 40, 46), shader=unlit_shader)
Entity(parent=sniper_model, model='cube', position=(0, 0.056, 0.06), scale=(0.08, 0.016, 0.48), color=GOLD, shader=unlit_shader)
Entity(parent=sniper_model, model='cube', position=(0, 0.02, 0.45), scale=(0.032, 0.032, 0.48), color=rgb(72, 76, 84), shader=unlit_shader)
Entity(parent=sniper_model, model='cube', position=(0, 0.11, 0.06), scale=(0.052, 0.052, 0.24), color=rgb(18, 20, 24), shader=unlit_shader)
Entity(parent=sniper_model, model='cube', position=(0, -0.04, -0.32), scale=(0.07, 0.12, 0.26), color=rgb(32, 36, 42), shader=unlit_shader)
sniper_mag = Entity(parent=sniper_model, model='cube', position=(0, -0.09, 0.02), scale=(0.05, 0.11, 0.11), color=rgb(24, 26, 30), shader=unlit_shader)
sniper_bolt = Entity(parent=sniper_model, model='cube', rotation=(0, 0, 20), position=(-0.05, 0.05, -0.06), scale=(0.07, 0.018, 0.018), color=GOLD, shader=unlit_shader)

pistol_model = Entity(parent=weapon_holder, enabled=False)
Entity(parent=pistol_model, model='cube', position=(0, 0.005, 0.02), scale=(0.055, 0.035, 0.24), color=rgb(26, 28, 32), shader=unlit_shader)
Entity(parent=pistol_model, model='cube', position=(0, -0.06, -0.05), rotation=(14, 0, 0), scale=(0.055, 0.14, 0.075), color=rgb(26, 28, 32), shader=unlit_shader)
pistol_slide = Entity(parent=pistol_model, model='cube', position=(0, 0.038, 0.04), scale=(0.062, 0.052, 0.27), color=rgb(68, 72, 82), shader=unlit_shader)
pistol_mag = Entity(parent=pistol_model, model='cube', position=(0, -0.08, -0.055), rotation=(14, 0, 0), scale=(0.04, 0.11, 0.055), color=rgb(44, 46, 52), shader=unlit_shader)

knife_model = Entity(parent=weapon_holder, enabled=False, position=(-0.05, -0.04, -0.05), rotation=(-25, -20, 12))
Entity(parent=knife_model, model='cube', position=(0, 0, -0.07), scale=(0.035, 0.045, 0.15), color=rgb(35, 35, 38), shader=unlit_shader)
Entity(parent=knife_model, model='cube', position=(0, 0.01, 0.08), scale=(0.012, 0.042, 0.22), color=rgb(205, 212, 220), shader=unlit_shader)

c4_viewmodel = Entity(parent=weapon_holder, enabled=False, position=(-0.06, -0.03, 0.02), rotation=(-12, -16, 4))
Entity(parent=c4_viewmodel, model='cube', scale=(0.18, 0.07, 0.13), color=rgb(142, 42, 34), shader=unlit_shader)
Entity(parent=c4_viewmodel, model='cube', position=(0, 0.04, 0), scale=(0.10, 0.015, 0.06), color=rgb(34, 197, 94), shader=unlit_shader)

grenade_viewmodel = Entity(parent=weapon_holder, enabled=False, position=(-0.04, -0.02, 0.04))
grenade_body = Entity(parent=grenade_viewmodel, model='sphere', scale=0.11, color=rgb(220, 56, 46), shader=unlit_shader)
Entity(parent=grenade_viewmodel, model='cube', position=(0, 0.06, 0), scale=(0.03, 0.03, 0.03), color=rgb(200, 204, 210), shader=unlit_shader)

WEAPON_MODELS = {1: sniper_model, 2: pistol_model, 3: knife_model, 4: c4_viewmodel, 5: grenade_viewmodel}


# --- Боти CT ---
class TargetBot(Entity):
    def __init__(self, spawn_pos):
        super().__init__(position=spawn_pos)
        self.spawn_pos = Vec3(*spawn_pos)
        self.hp = 100
        self.speed = random.uniform(2.2, 3.4)
        self.dir = random.choice([-1, 1])
        self.stride_phase = random.uniform(0, 6.28)
        self.dying = False
        self.alive = True
        self.shoot_cd = random.uniform(1.2, 2.5)

        self.left_leg = Entity(parent=self, model='cube', position=(-0.18, 0.35, 0), scale=(0.24, 0.70, 0.24), color=rgb(58, 62, 68), collider='box', shader=basic_lighting_shader)
        self.right_leg = Entity(parent=self, model='cube', position=(0.18, 0.35, 0), scale=(0.24, 0.70, 0.24), color=rgb(58, 62, 68), collider='box', shader=basic_lighting_shader)
        self.body = Entity(parent=self, model='cube', position=(0, 1.05, 0), scale=(0.72, 0.82, 0.42), color=rgb(43, 69, 96), collider='box', shader=basic_lighting_shader)
        self.head = Entity(parent=self.body, model='sphere', position=(0, 0.72, 0), scale=(0.56, 0.52, 0.95), color=rgb(235, 195, 155), collider='sphere', shader=basic_lighting_shader)

        for part, is_h in ((self.body, False), (self.left_leg, False), (self.right_leg, False), (self.head, True)):
            part.owner = self
            part.is_head = is_h

    def update(self):
        if not self.alive or self.dying or round_over:
            return
        if bomb_planted and planted_site_pos:
            diff = Vec3(planted_site_pos.x - self.x, 0, planted_site_pos.z - self.z)
            if diff.length() > 3.0:
                self.position += diff.normalized() * self.speed * time.dt
        else:
            self.x += self.dir * self.speed * time.dt
            if abs(self.x - self.spawn_pos.x) > 4.2:
                self.dir *= -1

        self.stride_phase += time.dt * self.speed * 3.0
        self.left_leg.rotation_x = math.sin(self.stride_phase) * 28
        self.right_leg.rotation_x = -math.sin(self.stride_phase) * 28

        self.shoot_cd -= time.dt
        if self.shoot_cd <= 0:
            self.shoot_cd = random.uniform(1.0, 1.9)
            eye = self.world_position + Vec3(0, 1.55, 0)
            to_p = (player.world_position + Vec3(0, 1.3, 0)) - eye
            if to_p.length() < 42:
                hit = raycast(eye, to_p.normalized(), distance=to_p.length(), ignore=(self, self.body, self.head, self.left_leg, self.right_leg))
                if not hit.hit or hit.entity == player:
                    if random.random() < 0.35:
                        apply_player_damage(14)

    def take_damage(self, dmg, is_head=False):
        global money
        if not self.alive or self.dying:
            return
        total = dmg * 2.5 if is_head else dmg
        self.hp -= total
        self.body.blink(color.white, duration=0.08)
        self.body.animate_rotation_x(-16, duration=0.06)
        invoke(self.body.animate_rotation_x, 0, duration=0.14, delay=0.06)
        if self.hp <= 0:
            self.alive = False
            self.dying = True
            money = min(16000, money + 300)
            self.animate_rotation_x(86, duration=0.32, curve=curve.out_cubic)
            invoke(self.hide_after_fall, delay=1.0)
            check_round_win()

    def hide_after_fall(self):
        self.enabled = False

    def reset_for_round(self):
        self.enabled = True
        self.alive = True
        self.dying = False
        self.hp = 100
        self.rotation_x = 0
        self.position = Vec3(self.spawn_pos)
        self.shoot_cd = random.uniform(1.2, 2.4)


bots = []
grenades = []

# --- Інтерфейс CS2 (з темними підкладками) ---
crosshair_h = Entity(parent=camera.ui, model='quad', scale=(0.022, 0.0025), color=color.lime, shader=unlit_shader)
crosshair_v = Entity(parent=camera.ui, model='quad', scale=(0.0025, 0.022), color=color.lime, shader=unlit_shader)
scope_overlay = Entity(parent=camera.ui, model='circle', scale=1.8, color=rgb(0, 0, 0, 215), shader=unlit_shader, enabled=False)
scope_line_h = Entity(parent=camera.ui, model='quad', scale=(2, 0.002), color=color.black, shader=unlit_shader, enabled=False)
scope_line_v = Entity(parent=camera.ui, model='quad', scale=(0.002, 2), color=color.black, shader=unlit_shader, enabled=False)

# Повне біле осліплення від сліпової гранати
flash_overlay = Entity(parent=camera.ui, model='quad', scale=(3, 2), z=-0.5, color=rgb(255, 255, 255, 0), shader=unlit_shader)

# Темні панелі HUD
Entity(parent=camera.ui, model='quad', position=(-0.67, 0.445, 0.05), scale=(0.40, 0.065), color=HUD_BG, shader=unlit_shader)
Entity(parent=camera.ui, model='quad', position=(0, 0.445, 0.05), scale=(0.44, 0.065), color=HUD_BG, shader=unlit_shader)
Entity(parent=camera.ui, model='quad', position=(-0.64, -0.435, 0.05), scale=(0.46, 0.075), color=HUD_BG, shader=unlit_shader)
Entity(parent=camera.ui, model='quad', position=(0.64, -0.355, 0.05), scale=(0.46, 0.22), color=HUD_BG, shader=unlit_shader)

score_text = Text(text='T 0 : 0 CT | Раунд 1 | 1:45', position=(-0.18, 0.455), scale=1.15, color=color.white)
map_text = Text(text='Sandstone Yard (F1/F2/F3)', position=(-0.85, 0.455), scale=1.0, color=AMBER)
hp_text = Text(text='HP: 100 | Броня: 100 | $1600', position=(-0.85, -0.425), scale=1.1, color=color.white)
ammo_text = Text(text='5 / 25 | [G]HE [Q]Дим [F]Сліп', position=(0.44, -0.425), scale=0.95, color=AMBER)
banner_text = Text(text='', position=(-0.24, 0.16), scale=1.5, color=AMBER)

slot_labels = {
    1: Text(text='[1] Снайперка AW-9', position=(0.44, -0.265), scale=0.92, color=AMBER),
    2: Text(text='[2] Пістолет P-226', position=(0.44, -0.300), scale=0.92, color=color.light_gray),
    3: Text(text='[3] Тактичний ніж', position=(0.44, -0.335), scale=0.92, color=color.light_gray),
    4: Text(text='[4] Бомба C4', position=(0.44, -0.370), scale=0.92, color=color.light_gray),
    5: Text(text='[5] Гранати (G/Q/F)', position=(0.44, -0.400), scale=0.92, color=color.light_gray),
}


def update_hud():
    timer_str = f'C4: {int(bomb_timer)}с' if bomb_planted else f'{int(round_time)//60}:{int(round_time)%60:02d}'
    score_text.text = f'T {t_score} : {ct_score} CT | Раунд {round_num} | {timer_str}'
    hp_text.text = f'HP: {hp} | Броня: {armor} | \${money}'
    g_info = f"HE:{grenade_stock['he']} Дим:{grenade_stock['smoke']} Сліп:{grenade_stock['flash']}"
    if current_slot == 3:
        ammo_text.text = f'БЛИЖНІЙ БІЙ | {g_info}'
    elif current_slot == 4:
        ammo_text.text = f'E або ЛКМ на A/B | {g_info}'
    elif current_slot == 5:
        ammo_text.text = f'Кидок [G/Q/F] | {g_info}'
    else:
        a = ammo[current_slot]
        ammo_text.text = f"{a['mag']} / {a['reserve']} | {g_info}"


def apply_player_damage(raw_dmg):
    global hp, armor
    if round_over:
        return
    absorbed = int(raw_dmg * 0.45) if armor > 0 else 0
    armor = max(0, armor - absorbed)
    hp = max(0, hp - (raw_dmg - absorbed))
    update_hud()
    if hp <= 0:
        end_round('CT', 'Ви загинули в бою')


def check_round_win():
    if all(not b.alive for b in bots):
        end_round('T', 'Усіх ботів CT знищено')


def end_round(winner, reason):
    global round_over, t_score, ct_score, money
    if round_over:
        return
    round_over = True
    if winner == 'T':
        t_score += 1
        money = min(16000, money + 3250)
        banner_text.color = AMBER
        banner_text.text = f'ПЕРЕМОГА T: {reason}'
    else:
        ct_score += 1
        money = min(16000, money + 1900)
        banner_text.color = color.cyan
        banner_text.text = f'ПЕРЕМОГА CT: {reason}'
    update_hud()
    invoke(start_new_round, delay=3.0)


def start_new_round():
    global hp, round_time, bomb_planted, bomb_timer, planted_site_pos, round_over, round_num, plant_hold, flash_alpha
    round_num += 1
    hp = 100
    round_time = 105.0
    bomb_planted = False
    bomb_timer = 40.0
    planted_site_pos = None
    plant_hold = 0.0
    round_over = False
    flash_alpha = 0.0
    banner_text.text = ''
    c4_entity.enabled = False
    ammo[1]['mag'], ammo[1]['reserve'] = 5, 25
    ammo[2]['mag'], ammo[2]['reserve'] = 12, 48
    player.position = Vec3(0, 1.5, -25)
    for b in bots:
        b.reset_for_round()
    update_hud()


def set_scope(active: bool):
    global is_scoped
    is_scoped = active and current_slot == 1
    camera.fov = 30 if is_scoped else 90
    player.mouse_sensitivity = Vec2(16, 16) if is_scoped else Vec2(45, 45)
    weapon_holder.enabled = not is_scoped
    scope_overlay.enabled = is_scoped
    scope_line_h.enabled = is_scoped
    scope_line_v.enabled = is_scoped
    crosshair_h.enabled = not is_scoped
    crosshair_v.enabled = not is_scoped


def switch_weapon(slot: int):
    global current_slot, is_reloading
    if slot not in (1, 2, 3, 4, 5):
        return
    current_slot = slot
    is_reloading = False
    set_scope(False)
    for k, mdl in WEAPON_MODELS.items():
        mdl.enabled = (k == slot)
        slot_labels[k].color = AMBER if k == slot else color.light_gray
    player.speed = WEAPON_STATS[slot]['speed']
    weapon_holder.y = -0.44
    weapon_holder.animate_y(-0.20, duration=0.20, curve=curve.out_cubic)
    update_hud()


def reload_weapon():
    global is_reloading
    if current_slot not in (1, 2) or is_reloading:
        return
    a = ammo[current_slot]
    if a['mag'] >= a['max_mag'] or a['reserve'] <= 0:
        return
    is_reloading = True
    set_scope(False)
    ammo_text.text = 'ПЕРЕЗАРЯДКА...'

    def finish():
        global is_reloading
        need = a['max_mag'] - a['mag']
        take = min(need, a['reserve'])
        a['mag'] += take
        a['reserve'] -= take
        is_reloading = False
        update_hud()

    invoke(finish, delay=1.3 if current_slot == 1 else 0.9)


def spawn_explosion_vfx(pos: Vec3, gtype: str):
    global camera_shake, flash_alpha
    if gtype == 'he':
        camera_shake = max(camera_shake, max(0.0, 0.25 - distance(player.position, pos) * 0.012))
        fireball = Entity(model='sphere', position=pos + Vec3(0, 0.4, 0), scale=0.6, color=rgb(255, 130, 32), shader=unlit_shader)
        fireball.animate_scale(4.6, duration=0.35, curve=curve.out_cubic)
        fireball.animate_color(rgb(40, 30, 26, 0), duration=0.38)
        invoke(destroy, fireball, delay=0.4)
        for _ in range(10):
            p = Entity(model='cube', position=pos + Vec3(0, 0.4, 0), scale=0.24, color=rgb(255, 185, 60), shader=unlit_shader)
            p.vel = Vec3(random.uniform(-7, 7), random.uniform(3, 10), random.uniform(-7, 7))
            p.life = 0.65
            vfx_entities.append(p)
    elif gtype == 'smoke':
        for _ in range(5):
            offset = Vec3(random.uniform(-1.1, 1.1), random.uniform(0.6, 1.8), random.uniform(-1.1, 1.1))
            s = Entity(model='sphere', position=pos + offset, scale=0.8, color=rgb(205, 212, 218, 220), shader=unlit_shader)
            s.animate_scale(3.4, duration=1.0, curve=curve.out_cubic)
            invoke(s.animate_color, rgb(205, 212, 218, 0), duration=1.5, delay=5.0)
            invoke(destroy, s, delay=6.6)
    elif gtype == 'flash':
        f = Entity(model='sphere', position=pos + Vec3(0, 0.3, 0), scale=1.2, color=rgb(255, 255, 255, 255), shader=unlit_shader)
        f.animate_scale(5.0, duration=0.18)
        invoke(destroy, f, delay=0.22)
        dist = distance(camera.world_position, pos)
        to_flash = (pos - camera.world_position).normalized()
        facing = camera.forward.dot(to_flash)
        if dist < 24 and facing > 0.15:
            flash_alpha = 1.0


def throw_grenade(gtype='he'):
    global selected_grenade
    if grenade_stock[gtype] <= 0 or round_over:
        return
    selected_grenade = gtype
    grenade_stock[gtype] -= 1
    col = rgb(220, 48, 48) if gtype == 'he' else (rgb(160, 170, 180) if gtype == 'smoke' else rgb(248, 250, 252))
    g = Entity(model='sphere', scale=0.18, color=col, position=camera.world_position + camera.forward * 0.8, shader=unlit_shader)
    g.vel = camera.forward * 16 + Vec3(0, 4.5, 0)
    g.fuse = 1.35 if gtype == 'flash' else 1.55
    g.gtype = gtype
    grenades.append(g)
    update_hud()


def fire_weapon(heavy_knife=False):
    global shots_cooldown
    if shots_cooldown > 0 or is_reloading or round_over:
        return
    if current_slot == 5:
        throw_grenade(selected_grenade)
        shots_cooldown = 0.5
        return
    if current_slot == 4:
        return

    stats = WEAPON_STATS[current_slot]
    if current_slot in (1, 2):
        if ammo[current_slot]['mag'] <= 0:
            reload_weapon()
            return
        ammo[current_slot]['mag'] -= 1
        update_hud()

    shots_cooldown = stats['cooldown']
    mdl = WEAPON_MODELS[current_slot]
    if current_slot == 3:
        mdl.animate_rotation((-12, 42, -32), duration=0.09)
        invoke(mdl.animate_rotation, (-25, -20, 12), duration=0.16, delay=0.09)
    elif current_slot == 1:
        mdl.animate_position((0, 0.04, -0.14), duration=0.06)
        invoke(mdl.animate_position, (0, 0, 0), duration=0.18, delay=0.06)
        invoke(sniper_bolt.animate_position, (-0.06, 0.07, -0.16), duration=0.14, delay=0.28)
        invoke(sniper_bolt.animate_position, (-0.05, 0.05, -0.06), duration=0.14, delay=0.48)
    else:
        mdl.animate_position((0, 0.025, -0.08), duration=0.05)
        pistol_slide.animate_position((0, 0.038, -0.02), duration=0.04)
        invoke(mdl.animate_position, (0, 0, 0), duration=0.12, delay=0.05)
        invoke(pistol_slide.animate_position, (0, 0.038, 0.04), duration=0.08, delay=0.04)

    hit = raycast(camera.world_position, camera.forward, distance=stats['range'], ignore=(player,))
    if hit.hit and hasattr(hit.entity, 'owner'):
        dmg = 90 if (current_slot == 3 and heavy_knife) else stats['damage']
        hit.entity.owner.take_damage(dmg, getattr(hit.entity, 'is_head', False))


def select_map(map_id: str, label: str):
    global t_score, ct_score, round_num
    t_score, ct_score, round_num = 0, 0, 0
    map_text.text = f'{label} (F1/F2/F3)'
    build_map(map_id)
    start_new_round()


def input(key):
    global armor, money
    if key == '1': switch_weapon(1)
    elif key == '2': switch_weapon(2)
    elif key == '3': switch_weapon(3)
    elif key == '4': switch_weapon(4)
    elif key == '5': switch_weapon(5)
    elif key == 'r': reload_weapon()
    elif key == 'g': throw_grenade('he')
    elif key == 'q': throw_grenade('smoke')
    elif key == 'f': throw_grenade('flash')
    elif key == 'b':
        if money >= 1000 and armor < 100:
            money -= 1000
            armor = 100
        elif money >= 300 and grenade_stock['he'] < 1:
            money -= 300
            grenade_stock['he'] += 1
        elif money >= 300 and grenade_stock['smoke'] < 1:
            money -= 300
            grenade_stock['smoke'] += 1
        elif money >= 200 and grenade_stock['flash'] < 1:
            money -= 200
            grenade_stock['flash'] += 1
        update_hud()
    elif key == 'f1': select_map('sandstone', 'Sandstone Yard')
    elif key == 'f2': select_map('reactor', 'Nordic Reactor')
    elif key == 'f3': select_map('bazaar', 'Crimson Bazaar')
    elif key == 'left mouse down': fire_weapon(False)
    elif key == 'right mouse down':
        if current_slot == 1: set_scope(not is_scoped)
        elif current_slot == 3: fire_weapon(True)
    elif key == 'escape': application.quit()


def update():
    global shots_cooldown, sway_x, sway_y, bob_time, last_yaw, last_pitch
    global round_time, bomb_planted, bomb_timer, planted_site_pos, plant_hold, money
    global camera_shake, flash_alpha

    if shots_cooldown > 0:
        shots_cooldown = max(0.0, shots_cooldown - time.dt)

    # Повне біле осліплення від флешки
    if flash_alpha > 0:
        flash_alpha = max(0.0, flash_alpha - time.dt * 0.42)
        flash_overlay.color = rgb(255, 255, 255, int(min(1.0, flash_alpha) * 255))
    else:
        flash_overlay.color = rgb(255, 255, 255, 0)

    # Тремтіння камери від вибуху
    if camera_shake > 0:
        camera_shake = max(0.0, camera_shake - time.dt * 0.8)
        camera.position = (random.uniform(-camera_shake, camera_shake), random.uniform(-camera_shake, camera_shake), 0)
    else:
        camera.position = (0, 0, 0)

    # Присідання (C / Ctrl)
    crouch = held_keys['c'] or held_keys['control']
    player.camera_pivot.y = lerp(player.camera_pivot.y, 1.25 if crouch else 2.0, min(1, time.dt * 12))

    # Таймери раунду та бомби C4
    if not round_over:
        if bomb_planted:
            bomb_timer -= time.dt
            if bomb_timer <= 0:
                spawn_explosion_vfx(planted_site_pos, 'he')
                end_round('T', 'Бомба C4 вибухнула!')
        else:
            round_time -= time.dt
            if round_time <= 0:
                end_round('CT', 'Час вичерпано')
        update_hud()

    # Закладка C4 на Пленті A / B клавішею E або ЛКМ (слот 4)
    planting_key = held_keys['e'] or (current_slot == 4 and mouse.left)
    if not bomb_planted and not round_over and planting_key:
        for site_name, site_pos in site_zones.items():
            if distance_xz(player.position, site_pos) < 5.5:
                plant_hold += time.dt
                banner_text.text = f'Закладка C4 ({site_name}): {int(plant_hold / 2.2 * 100)}%'
                if plant_hold >= 2.2:
                    bomb_planted = True
                    bomb_timer = 40.0
                    planted_site_pos = Vec3(player.x, player.y, player.z)
                    c4_entity.position = planted_site_pos + Vec3(0, 0.1, 0)
                    c4_entity.enabled = True
                    money = min(16000, money + 300)
                    banner_text.text = f'Бомбу закладено на {site_name}!'
                    invoke(setattr, banner_text, 'text', '', delay=2.0)
                    if current_slot == 4:
                        switch_weapon(1)
                break
    else:
        plant_hold = 0.0

    # Фізика гранат (HE / Smoke / Flash)
    for g in grenades[:]:
        g.fuse -= time.dt
        g.vel.y -= 18 * time.dt
        g.position += g.vel * time.dt
        if g.y < 0.1:
            g.y = 0.1
            g.vel.y *= -0.45
            g.vel.x *= 0.8
            g.vel.z *= 0.8
        if g.fuse <= 0:
            spawn_explosion_vfx(g.position, g.gtype)
            if g.gtype == 'he':
                for b in bots:
                    if b.alive and distance(b.position, g.position) < 8.0:
                        b.take_damage(85, False)
            grenades.remove(g)
            destroy(g)

    # Частинки вибуху
    for p in vfx_entities[:]:
        p.life -= time.dt
        p.vel.y -= 14 * time.dt
        p.position += p.vel * time.dt
        p.scale *= 0.96
        if p.life <= 0:
            vfx_entities.remove(p)
            destroy(p)

    # Захист від різкого стрибка камери
    dyaw = player.rotation_y - last_yaw
    dpitch = player.camera_pivot.rotation_x - last_pitch
    if abs(dyaw) > 35:
        player.rotation_y = last_yaw
        dyaw = 0
    if abs(dpitch) > 35:
        player.camera_pivot.rotation_x = last_pitch
        dpitch = 0
    last_yaw = player.rotation_y
    last_pitch = player.camera_pivot.rotation_x

    sway_x = lerp(sway_x, clamp(-dyaw * 0.004, -0.04, 0.04), min(1, time.dt * 12))
    sway_y = lerp(sway_y, clamp(dpitch * 0.004, -0.04, 0.04), min(1, time.dt * 12))
    moving = held_keys['w'] or held_keys['s'] or held_keys['a'] or held_keys['d']
    if moving:
        bob_time += time.dt * 10
    bob_y = math.sin(bob_time) * 0.014 if moving else math.sin(time.time() * 2.5) * 0.003
    weapon_holder.x = 0.28 + sway_x
    weapon_holder.y = lerp(weapon_holder.y, -0.20 + sway_y + bob_y, min(1, time.dt * 14))


build_map('sandstone')
update_hud()
app.run()
`;
