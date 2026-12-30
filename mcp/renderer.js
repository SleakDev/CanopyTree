// Private browser entry point. Use the studio's geometry and exporters directly;
// no UI, analytics, dev hooks, or persistent browser profile are needed.
import { generateTree, disposeTree } from '../src/tree/generate.js';
import { atAge } from '../src/tree/age.js';
import { createViewer } from '../src/scene.js';
import { createGroundProps } from '../src/ground.js';
import { exportTreeGLB } from '../src/export.js';

let viewer;
const files = new Map();

function capture(tree, params, options) {
  if (!viewer) {
    viewer = createViewer(document.body);
    viewer.setHidden(true);
  }
  const rootReach = tree.skeleton.roots.clearance;
  const ground = params.groundProps && !options.transparent
    ? createGroundProps({ ...atAge(params), rootReach, climate: tree.climate }) : null;
  viewer.scene.add(tree.group);
  try {
    viewer.setFurniture(ground?.group);
    viewer.setDetailShadows([tree.bark.mesh, ...tree.details]);
    viewer.setWindUniforms([...tree.windUniforms, ...(ground?.windUniforms ?? [])]);
    viewer.setBackdrop(params.backdrop);
    viewer.camera.aspect = options.width / options.height;
    viewer.camera.updateProjectionMatrix();
    viewer.frame(tree.bounds, {
      species: params.species, age: params.age, fitView: params.fitView,
      rootReach: tree.groundReach, seasonal: Boolean(tree.climate),
    });
    viewer.setSun(params.sunAzimuth, params.sunElevation, params.sunIntensity);
    const url = viewer.capture(options);
    if (!url.startsWith('data:image/png;base64,')) throw new Error('PNG capture failed');
    const data = url.slice(url.indexOf(',') + 1);
    const bytes = Uint8Array.fromBase64 ? Uint8Array.fromBase64(data)
      : Uint8Array.from(atob(data), char => char.charCodeAt(0));
    return new Blob([bytes], { type: 'image/png' });
  } finally {
    viewer.scene.remove(tree.group);
    viewer.setFurniture(null);
    viewer.setWindUniforms([]);
    ground?.dispose();
  }
}

window.renderTree = async ({ params, options }) => {
  const tree = await generateTree(params);
  try {
    if (options.formats.includes('png')) files.set('png', capture(tree, params, options));
    if (options.formats.includes('glb')) {
      files.set('glb', await exportTreeGLB(tree, { animated: options.animated, wind: params.wind }));
    }
    const { leaves, triangles, branches } = tree.stats;
    return { leaves, triangles, branches };
  } finally {
    disposeTree(tree);
  }
};

window.downloadTree = format => {
  const anchor = document.createElement('a');
  anchor.download = `tree.${format}`;
  anchor.href = URL.createObjectURL(files.get(format));
  anchor.click();
  files.delete(format);
  setTimeout(() => URL.revokeObjectURL(anchor.href), 1000);
};
