/** Names under which browsers draw WebGL on the processor. */
const SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render/i;

/** What draws WebGL 2 here: a graphics card, only the processor, or nothing. */
export function drawnBy() {
  if (!('DecompressionStream' in window)) return null;
  const probe = (failIfMajorPerformanceCaveat: boolean) => {
    const gl = document
      .createElement('canvas')
      .getContext('webgl2', { failIfMajorPerformanceCaveat });
    if (!gl) return null;
    // some browsers let the processor pass for a card; its name tells
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(
      gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER),
    );
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return SOFTWARE.test(name) ? 'processor' : 'card';
  };
  return probe(true) ?? (probe(false) && 'processor');
}
