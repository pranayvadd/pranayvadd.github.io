// Illustration of leader emergence: robots bond with those already followed,
// so small early differences grow until one robot leads.
{
  const ROBOT_COUNT = 10;
  const FOLLOW_BOND = 0.5;
  const MIN_FOLLOWERS = 3;
  const RETURN_DELAY_STEPS = 600;
  const SETTLED_STEPS = 900;
  const STEPS_PER_SECOND = 60;
  const MAX_FRAME_GAP_MS = 1000;

  const canvas = document.getElementById('swarm');
  const context = canvas.getContext('2d');
  const removeButton = document.getElementById('remove');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  // Positions are fractions of the canvas width and height.
  const robots = Array.from({ length: ROBOT_COUNT }, (_, i) => {
    const angle = (i / ROBOT_COUNT) * 2 * Math.PI;
    return {
      x: 0.5 + 0.36 * Math.cos(angle),
      y: 0.5 + 0.36 * Math.sin(angle),
      heading: angle + Math.PI / 2,
      bonds: Array.from({ length: ROBOT_COUNT }, () => Math.random() * 0.1),
      awaySteps: 0,
    };
  });
  let leader = -1;

  const isPresent = (robot) => robot.awaySteps === 0;
  const isFollowing = (robot, index) =>
    isPresent(robot) && index !== leader && leader >= 0 && robot.bonds[leader] > FOLLOW_BOND;

  function updateBonds() {
    const support = robots.map((_, j) =>
      robots.reduce((sum, robot, i) => (i !== j && isPresent(robot) ? sum + robot.bonds[j] : sum), 0));
    const candidates = robots.map((_, i) => i).filter((i) => isPresent(robots[i]));
    const favourite = candidates.reduce((best, i) => (support[i] > support[best] ? i : best));

    robots.forEach((robot, i) => {
      robot.bonds.forEach((bond, j) => {
        const grows = isPresent(robot) && j === favourite && i !== j;
        const target = grows ? 1 : 0.08;
        robot.bonds[j] += (target - bond) * 0.002 * (1 + (i % 4));
      });
    });

    const followers = robots.filter(
      (robot, i) => i !== favourite && isPresent(robot) && robot.bonds[favourite] > FOLLOW_BOND);
    leader = followers.length >= MIN_FOLLOWERS ? favourite : -1;
  }

  function moveRobots(step) {
    let place = 0;
    robots.forEach((robot, i) => {
      if (!isPresent(robot)) {
        robot.awaySteps -= 1;
        return;
      }
      const drift = step * 0.0035 + i * 2.4;
      let targetX = 0.5 + 0.36 * Math.cos(drift);
      let targetY = 0.5 + 0.36 * Math.sin(drift * 1.3);
      if (i === leader) {
        targetX = 0.5 + 0.2 * Math.cos(step * 0.004);
        targetY = 0.5 + 0.2 * Math.sin(step * 0.004);
      } else if (isFollowing(robot, i)) {
        const angle = robots[leader].heading + Math.PI + (place - 4) * 0.5;
        targetX = robots[leader].x + 0.2 * Math.cos(angle);
        targetY = robots[leader].y + 0.2 * Math.sin(angle);
        place += 1;
      }
      let dx = (targetX - robot.x) * 0.02;
      let dy = (targetY - robot.y) * 0.02;
      robots.forEach((other) => {
        const gapX = robot.x - other.x;
        const gapY = robot.y - other.y;
        const gap = Math.hypot(gapX, gapY);
        if (other !== robot && isPresent(other) && gap > 0 && gap < 0.13) {
          dx += (gapX / gap) * (0.13 - gap) * 0.05;
          dy += (gapY / gap) * (0.13 - gap) * 0.05;
        }
      });
      const speed = Math.hypot(dx, dy);
      const scale = speed > 0.003 ? 0.003 / speed : 1;
      robot.x = Math.min(0.94, Math.max(0.06, robot.x + dx * scale));
      robot.y = Math.min(0.94, Math.max(0.06, robot.y + dy * scale));
      if (speed > 0.0003) {
        const turn = Math.atan2(dy, dx) - robot.heading;
        robot.heading += Math.atan2(Math.sin(turn), Math.cos(turn)) * 0.06;
      }
    });
  }

  function draw() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const ratio = window.devicePixelRatio || 1;
    if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
    }
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);

    const style = getComputedStyle(canvas);
    const colours = Object.fromEntries(
      ['ink', 'floor', 'leader', 'follower'].map((name) => [name, style.getPropertyValue(`--${name}`)]));

    robots.forEach((robot, i) => {
      if (!isFollowing(robot, i)) return;
      context.strokeStyle = colours.follower;
      context.lineWidth = 1 + 3 * robot.bonds[leader];
      context.beginPath();
      context.moveTo(robot.x * width, robot.y * height);
      context.lineTo(robots[leader].x * width, robots[leader].y * height);
      context.stroke();
    });

    const size = width * 0.036;
    robots.forEach((robot, i) => {
      if (!isPresent(robot)) return;
      context.save();
      context.translate(robot.x * width, robot.y * height);
      context.rotate(robot.heading);
      context.fillStyle = colours.ink;
      context.fillRect(-size * 0.8, -size * 0.95, size * 0.7, size * 1.9);
      context.fillRect(size * 0.2, -size * 0.95, size * 0.7, size * 1.9);
      if (i === leader) context.fillStyle = colours.leader;
      else if (isFollowing(robot, i)) context.fillStyle = colours.follower;
      context.beginPath();
      context.roundRect(-size * 1.2, -size * 0.7, size * 2.4, size * 1.4, size * 0.3);
      context.fill();
      context.fillStyle = colours.floor;
      context.beginPath();
      context.arc(size * 0.7, 0, size * 0.22, 0, 2 * Math.PI);
      context.fill();
      context.restore();
    });
  }

  let step = 0;
  function advance() {
    step += 1;
    updateBonds();
    moveRobots(step);
  }

  function settle() {
    for (let i = 0; i < SETTLED_STEPS; i += 1) advance();
    draw();
  }

  // Steps follow elapsed time, so the speed does not depend on the display's frame rate.
  let previousTime = null;
  let pendingSteps = 0;
  function animate(time) {
    if (reducedMotion.matches) return;
    if (previousTime !== null) {
      const elapsed = Math.min(time - previousTime, MAX_FRAME_GAP_MS);
      pendingSteps += (elapsed * STEPS_PER_SECOND) / 1000;
    }
    previousTime = time;
    for (; pendingSteps >= 1; pendingSteps -= 1) advance();
    draw();
    requestAnimationFrame(animate);
  }

  removeButton.addEventListener('click', () => {
    if (leader < 0) return;
    robots[leader].awaySteps = RETURN_DELAY_STEPS;
    robots.forEach((robot) => { robot.bonds[leader] = 0; });
    leader = -1;
    if (reducedMotion.matches) settle();
  });

  const resizeObserver = new ResizeObserver(draw);
  resizeObserver.observe(canvas);
  settle();
  requestAnimationFrame(animate);
}
