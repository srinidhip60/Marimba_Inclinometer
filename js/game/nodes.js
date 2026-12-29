/* ============================================================================
   MARIMBA INCLINOMETER — Positive (Teal) & Negative (Gold) Charged Nodes
   Unique IDs, rail assignments, same-charge rail exclusion, collision detection,
   conflict warnings, and validation for every rail assignment.
   ============================================================================ */
(function (global) {
  'use strict';

  const MI = (global.MI = global.MI || {});
  const COLORS = MI.CONSTANTS.COLORS;

  const CHARGE = Object.freeze({
    POSITIVE: 'positive', // Teal
    NEGATIVE: 'negative'  // Gold
  });

  const NODE_RADIUS = 14;
  const COLLISION_DISTANCE = NODE_RADIUS * 2.25;

  function createNode(config) {
    const charge = config.charge === CHARGE.NEGATIVE ? CHARGE.NEGATIVE : CHARGE.POSITIVE;
    return {
      id: String(config.id),
      charge,
      color: charge === CHARGE.POSITIVE ? COLORS.tealBright : COLORS.goldBright,
      railId: config.railId || null,
      t: typeof config.t === 'number' ? Math.max(0.08, Math.min(0.92, config.t)) : 0.5,
      x: Number(config.x) || 0,
      y: Number(config.y) || 0,
      radius: Number(config.radius) || NODE_RADIUS,
      phase: Number(config.phase) || 0,
      conflict: false,
      conflictReason: ''
    };
  }

  function validateRailAssignment(node, railId, allNodes, railsById) {
    if (!node || !node.id) {
      return { valid: false, reason: 'INVALID_NODE', message: 'Node is missing a valid ID.' };
    }
    if (!railId || (railsById && !railsById[railId])) {
      return { valid: false, reason: 'UNKNOWN_RAIL', message: `Rail "${railId}" does not exist.` };
    }

    const list = Array.isArray(allNodes) ? allNodes : [];
    for (let i = 0; i < list.length; i++) {
      const other = list[i];
      if (!other || other.id === node.id) continue;
      if (other.railId === railId && other.charge === node.charge) {
        return {
          valid: false,
          reason: 'SAME_CHARGE_CONFLICT',
          conflictingNodeId: other.id,
          railId,
          charge: node.charge,
          message: `Conflict on ${railId}: ${node.charge.toUpperCase()} node ${node.id} cannot share rail with ${other.id}.`
        };
      }
    }

    return { valid: true, reason: 'OK', railId };
  }

  function positionNodeOnRail(node, rail, t = node.t) {
    if (!rail || !MI.rails) return node;
    const clampedT = Math.max(0.08, Math.min(0.92, t));
    const normalOffset = node.charge === CHARGE.POSITIVE ? -14 : 14;
    const pt = MI.rails.pointOnRail(rail, clampedT, normalOffset);
    node.t = clampedT;
    node.x = pt.x;
    node.y = pt.y;
    return node;
  }

  function assignNodeToRail(node, railId, allNodes, railsById, t = node.t) {
    const validation = validateRailAssignment(node, railId, allNodes, railsById);
    if (!validation.valid) {
      node.conflict = true;
      node.conflictReason = validation.message;
      return validation;
    }

    node.railId = railId;
    node.conflict = false;
    node.conflictReason = '';
    if (railsById && railsById[railId]) {
      positionNodeOnRail(node, railsById[railId], t);
    }
    return validation;
  }

  const LEVEL_NODE_SPECS = {
    1: [
      { id: 'L1-N1+', charge: CHARGE.POSITIVE, rail: 0, t: 0.34, phase: 0.0 },
      { id: 'L1-N2-', charge: CHARGE.NEGATIVE, rail: 1, t: 0.66, phase: 1.2 }
    ],
    2: [
      { id: 'L2-N1+', charge: CHARGE.POSITIVE, rail: 0, t: 0.30, phase: 0.2 },
      { id: 'L2-N2-', charge: CHARGE.NEGATIVE, rail: 1, t: 0.56, phase: 1.4 },
      { id: 'L2-N3+', charge: CHARGE.POSITIVE, rail: 2, t: 0.68, phase: 2.6 }
    ],
    3: [
      { id: 'L3-N1+', charge: CHARGE.POSITIVE, rail: 0, t: 0.28, phase: 0.1 },
      { id: 'L3-N2-', charge: CHARGE.NEGATIVE, rail: 0, t: 0.72, phase: 0.9 },
      { id: 'L3-N3+', charge: CHARGE.POSITIVE, rail: 1, t: 0.45, phase: 1.7 },
      { id: 'L3-N4-', charge: CHARGE.NEGATIVE, rail: 2, t: 0.62, phase: 2.5 },
      { id: 'L3-N5+', charge: CHARGE.POSITIVE, rail: 3, t: 0.36, phase: 3.3 }
    ],
    4: [
      { id: 'L4-N1+', charge: CHARGE.POSITIVE, rail: 0, t: 0.28, phase: 0.1 },
      { id: 'L4-N2-', charge: CHARGE.NEGATIVE, rail: 0, t: 0.72, phase: 0.7 },
      { id: 'L4-N3+', charge: CHARGE.POSITIVE, rail: 1, t: 0.42, phase: 1.4 },
      { id: 'L4-N4-', charge: CHARGE.NEGATIVE, rail: 2, t: 0.58, phase: 2.1 },
      { id: 'L4-N5+', charge: CHARGE.POSITIVE, rail: 3, t: 0.34, phase: 2.8 },
      { id: 'L4-N6-', charge: CHARGE.NEGATIVE, rail: 4, t: 0.66, phase: 3.5 }
    ],
    5: [
      { id: 'L5-N1+', charge: CHARGE.POSITIVE, rail: 0, t: 0.25, phase: 0.0 },
      { id: 'L5-N2-', charge: CHARGE.NEGATIVE, rail: 0, t: 0.74, phase: 0.6 },
      { id: 'L5-N3+', charge: CHARGE.POSITIVE, rail: 1, t: 0.42, phase: 1.2 },
      { id: 'L5-N4-', charge: CHARGE.NEGATIVE, rail: 2, t: 0.58, phase: 1.8 },
      { id: 'L5-N5+', charge: CHARGE.POSITIVE, rail: 3, t: 0.32, phase: 2.4 },
      { id: 'L5-N6-', charge: CHARGE.NEGATIVE, rail: 4, t: 0.68, phase: 3.0 },
      { id: 'L5-N7+', charge: CHARGE.POSITIVE, rail: 5, t: 0.50, phase: 3.6 }
    ]
  };

  function buildLevelNodes(level, rails) {
    const list = Array.isArray(rails) ? rails : [];
    if (list.length === 0) return [];

    const railsById = MI.rails ? MI.rails.indexRailsById(list) : {};
    const nodes = [];
    const levelId = (level && level.id) || 1;
    const preset = LEVEL_NODE_SPECS[levelId];

    if (preset) {
      for (let i = 0; i < preset.length; i++) {
        const sp = preset[i];
        const rail = list[Math.min(list.length - 1, sp.rail)];
        const node = createNode({ id: sp.id, charge: sp.charge, t: sp.t, phase: sp.phase });
        assignNodeToRail(node, rail.id, nodes, railsById, sp.t);
        nodes.push(node);
      }
      return nodes;
    }

    for (let i = 0; i < list.length; i++) {
      const rail = list[i];
      const posNode = createNode({
        id: `L${levelId}-N${i * 2 + 1}+`,
        charge: CHARGE.POSITIVE,
        t: 0.28 + ((i % 2) * 0.14),
        phase: i * 0.9
      });
      assignNodeToRail(posNode, rail.id, nodes, railsById, posNode.t);
      nodes.push(posNode);

      if (i % 2 === 0) {
        const negNode = createNode({
          id: `L${levelId}-N${i * 2 + 2}-`,
          charge: CHARGE.NEGATIVE,
          t: 0.72 - ((i % 2) * 0.12),
          phase: i * 1.1 + 0.5
        });
        assignNodeToRail(negNode, rail.id, nodes, railsById, negNode.t);
        nodes.push(negNode);
      }
    }

    return nodes;
  }

  function detectCollisionsAndConflicts(nodes, railsById) {
    const list = Array.isArray(nodes) ? nodes : [];
    const collisions = [];
    const conflicts = [];

    for (let i = 0; i < list.length; i++) {
      list[i].conflict = false;
      list[i].conflictReason = '';
    }

    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      const v = validateRailAssignment(a, a.railId, list, railsById);
      if (!v.valid) {
        a.conflict = true;
        a.conflictReason = v.message;
        conflicts.push(v);
      }

      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        if (dist <= COLLISION_DISTANCE) {
          const sameCharge = a.charge === b.charge;
          if (sameCharge) {
            a.conflict = true;
            b.conflict = true;
            a.conflictReason = `Collision between ${a.id} and ${b.id}`;
            b.conflictReason = a.conflictReason;
          }
          collisions.push({
            nodeA: a.id,
            nodeB: b.id,
            distance: Math.round(dist * 10) / 10,
            sameCharge,
            midpoint: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
          });
        }
      }
    }

    return {
      hasConflicts: conflicts.length > 0 || collisions.some((c) => c.sameCharge),
      conflicts,
      collisions
    };
  }

  function drawNodeNetwork(ctx, nodes, report, time = 0, alpha = 1) {
    const list = Array.isArray(nodes) ? nodes : [];
    if (list.length === 0) return;

    ctx.save();
    ctx.globalAlpha = alpha;

    if (report && Array.isArray(report.collisions)) {
      for (let i = 0; i < report.collisions.length; i++) {
        const c = report.collisions[i];
        if (!c.sameCharge) continue;
        ctx.save();
        ctx.strokeStyle = 'rgba(239, 111, 108, 0.85)';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(c.midpoint.x, c.midpoint.y, 22 + Math.sin(time * 8) * 3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    for (let i = 0; i < list.length; i++) {
      const n = list[i];
      const isPos = n.charge === CHARGE.POSITIVE;
      const pulse = 0.75 + 0.25 * Math.sin(time * 3.4 + n.phase);
      const r = n.radius;

      ctx.save();
      ctx.translate(n.x, n.y);

      const aura = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 1.9);
      if (n.conflict) {
        aura.addColorStop(0, 'rgba(239, 111, 108, 0.55)');
        aura.addColorStop(1, 'rgba(239, 111, 108, 0)');
      } else if (isPos) {
        aura.addColorStop(0, `rgba(94, 242, 232, ${0.42 * pulse})`);
        aura.addColorStop(1, 'rgba(94, 242, 232, 0)');
      } else {
        aura.addColorStop(0, `rgba(249, 229, 166, ${0.42 * pulse})`);
        aura.addColorStop(1, 'rgba(249, 229, 166, 0)');
      }
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.9, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isPos ? '#0f4f5c' : '#523a12';
      ctx.strokeStyle = n.conflict
        ? COLORS.danger
        : isPos
        ? COLORS.tealBright
        : COLORS.goldBright;
      ctx.lineWidth = n.conflict ? 2.4 : 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = isPos ? '#d8fffb' : '#fff8dc';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-4.5, 0);
      ctx.lineTo(4.5, 0);
      if (isPos) {
        ctx.moveTo(0, -4.5);
        ctx.lineTo(0, 4.5);
      }
      ctx.stroke();

      ctx.restore();
    }

    ctx.restore();
  }

  MI.nodes = {
    CHARGE,
    NODE_RADIUS,
    COLLISION_DISTANCE,
    createNode,
    validateRailAssignment,
    positionNodeOnRail,
    assignNodeToRail,
    buildLevelNodes,
    detectCollisionsAndConflicts,
    drawNodeNetwork
  };
})(window);
