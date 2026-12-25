import type { BufferGeometry, Mesh, MeshStandardMaterial } from "three";
import type { SceneBody } from "../src/scene/BodyMesh";
import type { Drawn } from "../src/scene/drawn";

export type Drawable = Mesh<BufferGeometry, MeshStandardMaterial>;

/** The meshes of a drawn body, by what they are: BodyMesh.ts puts them in its group in this order, and leaves out what the body does not have. */
export interface BodyParts {
  readonly shell: Drawable;
  /** The body's own fibers, which hang under the shell: the solid pieces, and the faint ones. */
  readonly wound: readonly [solid: Drawable, faint: Drawable];
  /** The thread that ties it in and is taken ahead, and the one that ties it off. */
  readonly bound?: Drawable;
  readonly tiedOff?: Drawable;
  /** What the thread holds where the body starts, and its free end, each as the body's own fibers are. */
  readonly held?: readonly [solid: Drawable, faint: Drawable];
  readonly free?: readonly [solid: Drawable, faint: Drawable];
  /** The loop of thread that a rope is twisted with. */
  readonly loop?: readonly [solid: Drawable, faint: Drawable];
  /** What is left of the free end at the turns that tie the body off, once it is cut. */
  readonly stub?: readonly [solid: Drawable, faint: Drawable];
}

export function bodyParts({ mesh }: Pick<Drawn, "mesh">, { ties }: Pick<SceneBody, "ties">): BodyParts {
  const left = [...mesh.children] as Drawable[];
  const next = (): Drawable => {
    const [first] = left.splice(0, 1);
    if (!first) throw new Error("the body's group has fewer meshes than its ties need");
    return first;
  };
  const both = () => [next(), next()] as const;
  const shell = next();
  const [bound, tiedOff] = [ties?.hold && next(), ties?.off && next()];
  const [held, free, loop, stub] = [ties?.hold && both(), ties?.strand && both(), ties?.strand?.loop && both(), ties?.strand && both()];
  if (left.length > 0) throw new Error("the body's group has more meshes than its ties need");
  if (shell.children.length !== 2) throw new Error("the shell has something under it that is not its fibers");
  return { shell, wound: shell.children as unknown as readonly [Drawable, Drawable], ...(bound && { bound }), ...(tiedOff && { tiedOff }), ...(held && { held }), ...(free && { free }), ...(loop && { loop }), ...(stub && { stub }) };
}

/** What a drawn wing case has under the turns that tie it down, but for the side those have at their front (threadSides.ts), which comes first and is asked about in threadSides.test.ts. */
export function wingParts({ mesh }: Pick<Drawn, "mesh">): readonly Drawable[] {
  const [side, ...parts] = mesh.children as Drawable[];
  if (side?.material !== (mesh as Drawable).material) throw new Error("the thread that ties a wing case down has a side at its front");
  return parts;
}
