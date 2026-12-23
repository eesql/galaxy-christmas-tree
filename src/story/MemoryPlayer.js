export function playable(rows, readyIds) {
  return rows.filter(row => readyIds.has(row.id));
}

export async function memories(rows, scene, view, signal) {
  if (!rows.length || signal.aborted) return;
  scene.setMode('SCATTER');
  await view.wait(1500, signal);

  for (const row of rows) {
    if (signal.aborted) return;
    if (!scene.focusPhoto(row.id)) continue;
    view.caption(row);
    await view.wait(row.duration, signal);
    // 跳过时由导演同步复位，旧播放流程不能覆盖新字幕。
    if (signal.aborted) return;
    view.caption(null);
    scene.setMode('SCATTER');
  }
}
