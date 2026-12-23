import type { ShellGeometry } from "@hnyta/geometry";
import { BufferAttribute, FrontSide, MeshStandardMaterial } from "three";
import { cutAt, isOn, segmentsFor } from "../play";
import { toBufferGeometry } from "./buffers";
import { layerMesh, NO_XRAY, type DrawnMesh } from "./drawn";
import { glassOf } from "./glass";
import { bodyGlass, type Look } from "./look";
import { isWound, woundSpans } from "./reach";
import { addReveal, giveLines, type RevealUniform, type Shaders } from "./reveal";

/** One drawn body shell, as the scene gets it. */
export interface SceneShell {
  readonly kind: "shell";
  /** Changes whenever the shell changes. */
  readonly key: string;
  /** The index of its step, in the pattern's steps. */
  readonly step: number;
  readonly shell: ShellGeometry;
  /** How far from the armature's axis the surface is that the shell leaves, at a place along it. */
  readonly radiusAt: (x_mm: number) => number;
  /** Whether it lies on what is under it, with no thickness, along part of its way. */
  readonly level: boolean;
  /** The shell's colour, from the materials library, and its finish (look.ts, shellLook). */
  readonly look: Look;
}

/** A shell made ready to draw: `mesh` is the shell, and `front` the disc over its moving front while it grows. */
export interface DrawnShell extends DrawnMesh {
  readonly front: DrawnMesh["mesh"];
}

/**
 * Where the front of a shell is when it has grown this far, from 0 to 1, and
 * how far it reaches from the axis there. Between two rings the side is
 * straight and `u` goes evenly, so the front is as far between the two in both
 * as the cut is, and a disc there meets the side exactly.
 */
export function frontOf(shell: ShellGeometry, grow: number): { readonly x_mm: number; readonly radius_mm: number } {
  const { positions, sides, rings } = shell;
  const { section, along } = cutAt(shell.u, shell.ringCount, grow, sides);
  const between = (from: number, to: number) => from + (to - from) * along;
  return {
    x_mm: between(positions[3 * sides * section]!, positions[3 * sides * (section + 1)]!),
    radius_mm: between(rings.radii_mm[section]!, rings.radii_mm[section + 1]!),
  };
}

/**
 * The disc over the front, one millimetre from its middle to its corners and
 * standing at x = 0: the shell's own last disc, which has the ring's corners
 * and faces the way the shell grows, made smaller or larger. No part of it is
 * ever past the front, so its `u` is 0 and the shader never cuts it.
 */
function frontDisc({ positions, normals, indices, ringCount, sides, rings }: ShellGeometry) {
  const first = sides * (ringCount + 1);
  const radius_mm = rings.radii_mm[ringCount - 1]!;
  const corners = positions.slice(3 * first, 3 * (first + sides)).map((value, i) => (i % 3 === 0 ? 0 : value / radius_mm));
  const geometry = toBufferGeometry({
    positions: corners,
    normals: normals.slice(3 * first, 3 * (first + sides)),
    indices: indices.slice(-3 * (sides - 2)).map((vertex) => vertex - first),
  });
  geometry.setAttribute("u", new BufferAttribute(new Float32Array(sides), 1));
  return geometry;
}

/**
 * Makes a body shell ready to draw. The typed arrays are shared with the
 * geometry package, not copied.
 *
 * The shell goes on by growing, and is drawn from its start as far as it has
 * grown, as a thread is. Its own two discs close it at the start, and at the
 * end once it is there. Until then it would be open at its moving front, and
 * what it goes over would show inside it, so a disc goes along with the front.
 */
export function makeShell(layer: SceneShell): DrawnShell {
  const { shell, look } = layer;
  const { u, ringCount, sides } = shell;
  const geometry = toBufferGeometry(shell);
  geometry.setAttribute("u", new BufferAttribute(u, 1));
  const p: RevealUniform = { value: 1 };
  const material = new MeshStandardMaterial({
    color: look.color,
    metalness: look.metalness,
    roughness: look.roughness,
    // Where a shell has no thickness it lies on the wire or the thread under it, or a hair inside it between two of its corners.
    // This pulls it forward, further than a thread is, so what is under it does not flicker through. It pulls most where the shell
    // is seen edge on, and there it would show through whatever goes in front of it, so a shell that needs no help gets none.
    polygonOffset: layer.level,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const lines = "reveal lip";
  const cut = (shaders: Shaders) => addReveal(shaders, p, true);
  giveLines(material, lines, cut);
  const glass = glassOf(material, bodyGlass(look.color), FrontSide, cut, lines);
  const mesh = layerMesh(geometry, material);
  const discGeometry = frontDisc(shell);
  const front = layerMesh(discGeometry, material);
  mesh.add(front);
  const spans = woundSpans(shell.positions, ringCount, sides);
  /** How many of its pieces between two rings are drawn when this much of it has grown. */
  const piecesAt = (grown: number) => segmentsFor(u, ringCount, grown, sides);
  return {
    mesh,
    front,
    show: (reveal) => {
      const grown = reveal.grow ?? 1;
      const part = isOn(reveal) && grown < 1;
      mesh.visible = isOn(reveal);
      // The far disc's own u is exactly 1. Rounding on its way through the shader may not put it past the end of the shell.
      p.value = grown < 1 ? grown : 2;
      // The indices hold the disc at the start, then the side piece by piece, then the disc at the end.
      geometry.setDrawRange(0, grown < 1 ? 3 * (sides - 2) + 6 * sides * piecesAt(grown) : shell.indices.length);
      front.visible = part;
      if (!part) return;
      const { x_mm, radius_mm } = frontOf(shell, grown);
      front.position.x = x_mm;
      front.scale.set(1, radius_mm, radius_mm);
    },
    reachAt: (x_mm, reveal) => (isWound(spans, piecesAt(reveal.grow ?? 1), x_mm) ? layer.radiusAt(x_mm) : 0),
    xray: { ...NO_XRAY, glass: [mesh, front].map((part) => ({ mesh: part, solid: material, worn: glass })) },
    dispose: () => {
      geometry.dispose();
      discGeometry.dispose();
      material.dispose();
      glass.dispose();
    },
  };
}
