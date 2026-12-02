export const maxGlideSpeed = 27;
export function validGlidePose(pose) {
  return pose && Number.isFinite(pose.height) && pose.height >= -4 && pose.height <= 155 &&
    Number.isFinite(pose.bank) && Math.abs(pose.bank) <= .56 &&
    (pose.pitch == null || Number.isFinite(pose.pitch) && pose.pitch >= -.25 && pose.pitch <= .43);
}
export function glideWindSpeed(vx, vy) {
  return Math.max(0, Math.hypot(vx || 0, vy || 0) - 8) * 1.2;
}
