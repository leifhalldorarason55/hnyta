import { Component, type ErrorInfo, type ReactNode } from "react";

/** True if this browser can make a WebGL 2 context, which three.js needs. Checked once, before the canvas is mounted. */
export function webglAvailable(): boolean {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return gl !== null;
  } catch {
    return false;
  }
}

/**
 * Shows `fallback` if the 3D scene throws, for example when the WebGL context
 * cannot be created after all, so the rest of the page keeps working, and tells
 * the page through `onError`. React only catches render errors in a class component.
 */
export class SceneBoundary extends Component<{ fallback: ReactNode; onError: () => void; children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  override componentDidCatch(error: unknown, info: ErrorInfo): void {
    console.error("The 3D view stopped:", error, info.componentStack);
    this.props.onError();
  }

  override render(): ReactNode {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
