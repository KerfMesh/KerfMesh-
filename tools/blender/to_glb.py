"""Bake a trusted Blender scene into one local glTF binary. See README.md."""
import argparse
import json
import math
from pathlib import Path
import struct
import sys
import tempfile

import bpy
import numpy as np
from mathutils import Matrix


def array(items, field, width=1, dtype=np.int32):
    data = np.empty(len(items) * width, dtype=dtype)
    items.foreach_get(field, data)
    return data


def copy_mesh(evaluated, scale):
    mesh = bpy.data.meshes.new_from_object(evaluated)
    if not mesh.polygons:
        raise ValueError(f'{evaluated.name}: expected a triangle surface')
    mesh.transform(Matrix.Scale(scale, 4))
    # Retain slot assignments but avoid exporting images or shader extensions.
    for index, slot in enumerate(evaluated.material_slots):
        if slot.material:
            color = bpy.data.materials.new(slot.material.name)
            color.diffuse_color = slot.material.diffuse_color
            color.metallic = slot.material.metallic
            color.roughness = slot.material.roughness
            mesh.materials[index] = color
    return mesh


def bake_shape(src, dst, frames, scale):
    topology = array(dst.data.loops, 'vertex_index')
    dst.shape_key_add(name='Basis')
    for index, frame in enumerate(frames[1:], start=1):
        bpy.context.scene.frame_set(frame)
        obj = src.evaluated_get(bpy.context.evaluated_depsgraph_get())
        mesh = obj.to_mesh()
        try:
            if len(mesh.vertices) != len(dst.data.vertices) or not np.array_equal(
                    array(mesh.loops, 'vertex_index'), topology):
                raise ValueError(f'{src.name}: topology changes at frame {frame}')
            coords = array(mesh.vertices, 'co', 3, np.float32) * scale
        finally:
            obj.to_mesh_clear()
        key = dst.shape_key_add(name=f'Frame {frame}', from_mix=False)
        key.data.foreach_set('co', coords)
        for k in range(index - 1, min(len(frames), index + 2)):
            key.value = float(k == index)
            key.keyframe_insert('value', frame=frames[k])
    for curve in dst.data.shape_keys.animation_data.action.fcurves:
        for point in curve.keyframe_points:
            point.interpolation = 'LINEAR'


def scene_copy(frames, scale):
    scene = bpy.context.scene
    sources = [o for o in bpy.context.visible_objects if o.type in {'MESH', 'CURVE'}]
    if not sources:
        raise ValueError('No visible meshes or curves')
    for src in sources:
        if len(frames) > 1 and src.type == 'CURVE' and src.data.shape_keys:
            # End caps are re-triangulated at each sample and have unstable indices.
            src.data.use_fill_caps = False
        if len(frames) > 1 and src.modifiers:
            raise ValueError(f'{src.name}: apply modifiers or use --pose FRAME')
    bpy.ops.object.select_all(action='DESELECT')
    result = []
    for src in sources:
        scene.frame_set(frames[0])
        evaluated = src.evaluated_get(bpy.context.evaluated_depsgraph_get())
        mesh = copy_mesh(evaluated, scale)
        copy = bpy.data.objects.new(src.name, mesh)
        scene.collection.objects.link(copy)
        copy.rotation_mode = 'QUATERNION'
        copy.select_set(True)
        if len(frames) > 1 and src.data.shape_keys:
            bake_shape(src, copy, frames, scale)
        result.append((src, copy))
    previous = {}
    for frame in frames:
        scene.frame_set(frame)
        for src, copy in result:
            world = src.matrix_world.copy()
            world.translation *= scale
            copy.location, rotation, copy.scale = world.decompose()
            if src in previous:
                rotation.make_compatible(previous[src])
            previous[src] = rotation
            copy.rotation_quaternion = rotation
            if len(frames) > 1:
                for path in ('location', 'rotation_quaternion', 'scale'):
                    copy.keyframe_insert(path, frame=frame)
    scene.frame_set(frames[0])
    for src, copy in result:
        original = src.name
        src.name = "Source"
        copy.name = original


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output', type=Path)
    parser.add_argument('--pose', type=int, help='Export only this frame')
    args = parser.parse_args(sys.argv[sys.argv.index('--') + 1:])
    if args.output.suffix.lower() != '.glb' or args.output.exists():
        parser.error('Choose a new .glb filename')
    scene = bpy.context.scene
    start, end = scene.frame_start, scene.frame_end
    if args.pose is None and (start == end or not any(
            obj.animation_data or getattr(obj.data, 'animation_data', None) or
            getattr(obj.data, 'shape_keys', None) for obj in scene.objects)):
        args.pose = start
    if args.pose is None and (start < 0 or end - start > 3600):
        parser.error('Use a nonnegative timeline of at most 3600 frames, or --pose FRAME')
    step = max(1, math.ceil((end - start) / 120))
    frames = [args.pose] if args.pose is not None else [*range(start, end, step), end]
    scene_copy(frames, scene.unit_settings.scale_length)
    with tempfile.TemporaryDirectory() as folder:
        path = Path(folder) / 'scene.glb'
        bpy.ops.export_scene.gltf(
            filepath=str(path), export_format='GLB', use_selection=True,
            export_yup=True, export_normals=False, export_texcoords=False,
            export_animation_mode='SCENE', export_anim_scene_split_object=False,
            export_anim_slide_to_zero=True,
            export_morph=True, export_morph_normal=False, export_try_sparse_sk=False,
            export_skins=False, export_animations=len(frames) > 1)
        data = path.read_bytes()
        size = struct.unpack_from('<I', data, 12)[0]
        model = json.loads(data[20:20 + size])
        if len(data) > 25 * 1024 * 1024 or model.get('extensionsRequired'):
            raise ValueError('Export exceeds 25 MiB or needs an unsupported extension')
        with args.output.open('xb') as out:
            out.write(data)
        print('Saved', args.output, len(data), 'bytes')


if __name__ == '__main__':
    main()
