// Test switches for measuring the 3D set on a real device. Read only when the
// address has ?debug, so visitors never get them. Each one overrides a single
// quality setting, to see what it costs on that phone:
//   ?stage=3d&debug&dpr=1     pixel ratio
//   &msaa=0                   multisampling in the lens's scene target
//   &post=0                   no lens pass (bloom, grade, grain): straight to screen
//   &shadows=0                no shadow map
//   &dust=100                 number of dust motes
//   &lights=0                 TV room without its four minor lights (radio, spill, sky fill, moon)
const q = new URLSearchParams(location.search);

/** Whether the page was opened with ?debug. */
export const debug = q.has('debug');

const num = (key: string) => {
  const v = debug ? q.get(key) : null;
  return v == null || v === '' || Number.isNaN(+v) ? undefined : +v;
};

export const tune = {
  dpr: num('dpr'),
  msaa: num('msaa'),
  post: num('post'),
  shadows: num('shadows'),
  dust: num('dust'),
  lights: num('lights'),
};
