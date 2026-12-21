"""
DEPTHBOUND — 3D Asset Generator for Blender (bpy)

Creates a stylized "Ancient Underground Crystal Altar" (Древний подземный алтарь
с бирюзовым кристаллом) with Principled BSDF materials, glowing carved runes,
moody underground lighting, and an orthographic camera configured to export
a transparent PNG sprite ready for the 2D game.

Run inside Blender or via LLM Orchestra Bridge:
  /Applications/Blender.app/Contents/MacOS/Blender --background --python tools/blender_altar.py
"""

import math
import os
import tempfile
import bpy


def clear_scene():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)


def make_material(name, base_color, roughness=0.65, metallic=0.0, emission_color=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
        bsdf.inputs["Roughness"].default_value = roughness
        bsdf.inputs["Metallic"].default_value = metallic
        if emission_color and "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (*emission_color, 1.0)
            bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def add_bevel(obj, width=0.04, segments=2):
    mod = obj.modifiers.new(name="Bevel", type="BEVEL")
    mod.width = width
    mod.segments = segments


def build_altar():
    clear_scene()

    mat_stone_dark = make_material("AltarStoneDark", (0.14, 0.13, 0.20), roughness=0.85)
    mat_stone_mid = make_material("AltarStoneMid", (0.22, 0.21, 0.30), roughness=0.75)
    mat_metal = make_material("AltarMetal", (0.35, 0.30, 0.48), roughness=0.35, metallic=0.85)
    mat_crystal = make_material(
        "AbyssCrystal",
        (0.18, 0.88, 0.95),
        roughness=0.12,
        metallic=0.1,
        emission_color=(0.15, 0.92, 1.0),
        emission_strength=4.5,
    )
    mat_rune = make_material(
        "GlowingRune",
        (0.25, 0.95, 1.0),
        roughness=0.2,
        emission_color=(0.20, 0.95, 1.0),
        emission_strength=6.0,
    )

    tiers = [
        ("Altar_Base_Step1", (0, 0, 0.16), (1.35, 1.35, 0.16), mat_stone_dark),
        ("Altar_Base_Step2", (0, 0, 0.44), (1.02, 1.02, 0.14), mat_stone_mid),
        ("Altar_Pedestal", (0, 0, 0.82), (0.68, 0.68, 0.26), mat_stone_dark),
    ]
    for name, loc, scale, mat in tiers:
        bpy.ops.mesh.primitive_cube_add(location=loc, scale=scale)
        obj = bpy.context.active_object
        obj.name = name
        obj.data.materials.append(mat)
        add_bevel(obj, 0.04, 2)

    for idx, x_off in enumerate((-0.38, 0.0, 0.38)):
        bpy.ops.mesh.primitive_cube_add(location=(x_off, -0.69, 0.82), scale=(0.06, 0.02, 0.16))
        rune = bpy.context.active_object
        rune.name = f"Altar_Rune_{idx + 1}"
        rune.data.materials.append(mat_rune)

    for i in range(4):
        ang = math.radians(45 + i * 90)
        px, py = math.cos(ang) * 0.86, math.sin(ang) * 0.86
        bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.11, depth=1.15, location=(px, py, 1.15))
        pil = bpy.context.active_object
        pil.name = f"Altar_Pillar_{i + 1}"
        pil.data.materials.append(mat_metal)
        add_bevel(pil, 0.02, 1)

    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.45, location=(0, 0, 1.85))
    crystal = bpy.context.active_object
    crystal.name = "Altar_MainCrystal"
    crystal.scale = (0.72, 0.72, 1.45)
    crystal.rotation_euler = (0.0, 0.0, math.radians(22))
    crystal.data.materials.append(mat_crystal)

    for i in range(3):
        ang = math.radians(i * 120 + 20)
        bpy.ops.mesh.primitive_ico_sphere_add(
            subdivisions=1,
            radius=0.13,
            location=(math.cos(ang) * 0.62, math.sin(ang) * 0.62, 1.7 + (i % 2) * 0.25),
        )
        shard = bpy.context.active_object
        shard.name = f"Altar_Shard_{i + 1}"
        shard.scale = (0.6, 0.6, 1.5)
        shard.data.materials.append(mat_crystal)

    bpy.ops.object.light_add(type="POINT", location=(0, -0.3, 1.85))
    core_light = bpy.context.active_object
    core_light.name = "Crystal_Core_Light"
    core_light.data.energy = 120
    core_light.data.color = (0.2, 0.95, 1.0)

    bpy.ops.object.light_add(type="AREA", location=(2.8, -3.2, 3.6))
    key_light = bpy.context.active_object
    key_light.name = "Key_Rim_Light"
    key_light.data.energy = 180
    key_light.data.color = (0.68, 0.62, 1.0)
    key_light.rotation_euler = (math.radians(52), 0, math.radians(38))

    bpy.ops.object.camera_add(location=(0, -5.5, 1.45), rotation=(math.radians(84), 0, 0))
    cam = bpy.context.active_object
    cam.name = "Sprite_Ortho_Camera"
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = 3.8
    bpy.context.scene.camera = cam

    scene = bpy.context.scene
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.resolution_x = 512
    scene.render.resolution_y = 512
    out_png = os.path.join(tempfile.gettempdir(), "depthbound_altar.png")
    scene.render.filepath = out_png
    print("DEPTHBOUND Ancient Altar created! Ready to render PNG to:", out_png)


if __name__ == "__main__":
    build_altar()
