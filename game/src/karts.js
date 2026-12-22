/**
 * Kart physics and racing line AI.
 * Handles player kart control, AI karts with rubber-banding,
 * drift mechanics, and item pickup.
 */

import { PLAYER, AI, ITEMS, PHYSICS, GAME, PALETTE } from './config.js';

/**
 * Player kart class - handles input, drifting, items.
 */
export class PlayerKart {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.width = PLAYER.width;
    this.height = PLAYER.height;
    this.angle = 0;
    this.speed = 0;
    this.targetSpeed = 0;
    this.driftAngle = 0;
    this.driftTime = 0;
    this.isDrifting = false;
    this.miniTurboReady = true;
    this.miniTurboCooldown = 0;
    this.item = null; // current item
    this.invulnerable = 0;
    this.spinTime = 0;
    this.color = PALETTE.player1;
    this.oilSlickPlaced = false;
    this.oilSlickTimer = 0;
    this.itemTimer = 0;
  }

  /**
   * Handle input from the input system.
   * @param {number} direction - -1 (left), 0 (straight), 1 (right)
   * @param {boolean} accelerate - true when accelerating
   * @param {boolean} brake - true when braking
   * @param {boolean} drift - true when holding drift
   */
  handleInput(direction, accelerate, brake, drift, dt = 1/60) {
    // If spinning, ignore input
    if (this.spinTime > 0) {
      this.spinTime -= dt;
      return;
    }

    // If invulnerable, reduce timer
    if (this.invulnerable > 0) {
      this.invulnerable -= dt;
    }

    // Handle drift
    if (drift && this.speed > PLAYER.minDriftSpeed && !this.isDrifting && this.miniTurboReady) {
      this.isDrifting = true;
      this.driftAngle = direction;
      this.driftTime = 0;
    }

    if (this.isDrifting) {
      this.driftTime += dt;

      // Max drift time
      if (this.driftTime >= PLAYER.maxDriftTime) {
        this.releaseDrift();
        return;
      }

      // Drift turning is enhanced
      this.angle += this.driftAngle * PLAYER.driftTurnMultiplier * dt;
    } else {
      // Regular turning based on speed
      const turnFactor = Math.abs(this.speed) / 500; // faster = less responsive
      this.angle += direction / (50 + turnFactor * Math.abs(this.speed)) * dt;
    }

    // Update speed target
    if (accelerate) {
      this.targetSpeed = PLAYER.speed;
    } else if (brake) {
      this.targetSpeed = -PLAYER.reverseSpeed;
    } else {
      // Accelerate to target if not already there
      if (Math.abs(this.speed - this.targetSpeed) < 50) {
        this.speed = this.targetSpeed;
      } else {
        this.speed += (this.targetSpeed - this.speed) * 0.1;
      }
    }

    // Mini-turbo cooldown
    if (!this.miniTurboReady) {
      this.miniTurboCooldown -= dt;
      if (this.miniTurboCooldown <= 0) {
        this.miniTurboReady = true;
      }
    }
  }

  /**
   * Release the drift and apply mini-turbo boost.
   */
  releaseDrift() {
    this.isDrifting = false;
    this.driftTime = 0;
    this.driftAngle = 0;

    // Apply mini-turbo if ready
    if (this.miniTurboReady) {
      this.speed += PLAYER.miniTurboBoost;
      this.miniTurboReady = false;
      this.miniTurboCooldown = PLAYER.miniTurboCooldown;

      // Clamp speed max
      if (this.speed > PLAYER.speed * 1.5) {
        this.speed = PLAYER.speed * 1.5;
      }
    }
  }

  /**
   * Update player position and physics.
   * @param {number} dt - Delta time in seconds
   * @param {number} cameraAngle - Current camera angle for scrolling
   */
  update(dt, cameraAngle) {
    // Reduce speed due to drag
    this.speed *= PHYSICS.drag;

    // Apply friction when on ground (simplified)
    //this.speed *= PHYSICS.groundDrag;

    // Update position based on speed and angle
    const dx = Math.sin(this.angle) * this.speed * dt;
    const dy = Math.cos(this.angle) * this.speed * dt;

    this.x += dx;
    this.y += dy;

    // Screen wrap (optional)
    if (PHYSICS.screenWrap) {
      if (this.x < 0) this.x = 1280;
      if (this.x > 1280) this.x = 0;
      if (this.y < 0) this.y = 720;
      if (this.y > 720) this.y = 0;
    }

    // Invulnerable fade
    if (this.invulnerable > 0 && Math.floor(this.invulnerable * 10) % 2 === 1) {
      // Will be handled in rendering
    }

    // Spin decay
    if (this.spinTime > 0) {
      this.spinTime -= dt;
      if (this.spinTime <= 0) {
        this.spinTime = 0;
      }
    }
  }

  /**
   * Activate hit/spin state after collision.
   */
  hit() {
    this.invulnerable = PHYSICS.invulnerableDuration;
    this.spinTime = PHYSICS.spinDuration;
    this.speed = 0; // stop immediately on hit
    this.isDrifting = false;
  }

  /**
   * Pick up an item.
   * @param {string} itemType - Type of item to assign
   */
  pickItem(itemType) {
    this.item = itemType;
    // Items have automatic effects based on type
    // Set a timer for automatic item use
    this.itemTimer = GAME.itemDuration || 5.0; // seconds before auto-use
  }

  /**
   * Update item timer.
   * @param {number} dt - Delta time in seconds
   */
  updateItem(dt) {
    if (this.item && this.itemTimer > 0) {
      this.itemTimer -= dt;
      if (this.itemTimer <= 0) {
        this.useItem();
        this.itemTimer = GAME.itemDuration || 5.0; // reset for potential re-use
      }
    }
  }

  /**
   * Use the current item.
   */
  useItem() {
    if (!this.item) return;

    switch (this.item) {
      case 'pepper_boost':
        // Speed boost
        this.speed += PHYSICS.pepperBoostSpeed || 300;
        break;
      case 'bubble_shield':
        // Grant temporary invulnerability
        this.invulnerable = PHYSICS.bubbleShieldDuration || 3.0;
        break;
      case 'ember_seeker':
        // Homing effect - briefly guide toward leader
        break;
      case 'oil_slick':
        // Reduce traction temporarily
        this.speed *= 0.8;
        break;
      case 'nitro':
        // Nitro boost
        this.speed += PHYSICS.nitroSpeed || 500;
        break;
    }

    this.item = null;
  }
}

/**
 * AI Kart class - computer-controlled opponents.
 */
export class AIKart {
  constructor(index, skillLevel) {
    this.index = index;
    this.skillLevel = skillLevel || AI.skillLevels[index] || 0.5;
    this.x = 640 + (index - 1) * 80; // start positions spread out
    this.y = 600;
    this.width = PLAYER.width;
    this.height = PLAYER.height;
    this.angle = Math.PI; // facing backwards initially
    this.speed = 0;
    this.targetSpeed = 0;
    this.driftAngle = 0;
    this.driftTime = 0;
    this.isDrifting = false;
    this.miniTurboReady = true;
    this.miniTurboCooldown = 0;
    this.item = null;
    this.invulnerable = 0;
    this.spinTime = 0;
    this.color = PALETTE.ai[index] || PALETTE.ai[0];
    this.lap = 0;
    this.totalDistance = 0;
    this.bestLap = Infinity;
    this.direction = 0; // steering direction for this frame
    this.oilSlickPlaced = false;
    this.oilSlickTimer = 0;
    this.itemTimer = 0;
  }

  /**
   * AI decision-making: decide acceleration, braking, and turning.
   * Uses racing line and rubber-banding.
   * @param {Object} worldState - Current world state including player position
   * @returns {{direction: number, accelerate: boolean, brake: boolean, drift: boolean}}
   */
  decideActions(worldState) {
    const direction = this.calculateSteering(worldState);
    const { accelerate, brake } = this.calculateThrottle(worldState);
    const drift = this.shouldDrift(worldState);

    return { direction, accelerate, brake, drift };
  }

  /**
   * Calculate steering direction using racing line.
   * @param {Object} worldState - Current world state
   * @returns {number} -1 for left, 1 for right, 0 for straight
   */
  calculateSteering(worldState) {
    // Find the racing line - the optimal path through the track
    // Simplified: steer toward the center of the road ahead

    // Project forward to find the center point
    const lookAhead = 200 + this.speed / 2; // further lookahead at higher speed
    const lookX = this.x + Math.sin(this.angle) * lookAhead;
    const lookY = this.y + Math.cos(this.angle) * lookAhead;

    // Simple track center approximation - midpoint of the track width
    const trackCenterX = 640; // track center X
    const trackCenterY = 360; // track center Y

    // Calculate desired angle toward track center
    let desiredAngle = Math.atan2(trackCenterX - lookX, trackCenterY - lookY);

    // Account for camera angle / track orientation
    //const cameraAdjust = worldState.cameraAngle || 0;
    //desiredAngle -= cameraAdjust;

    // Normalize angle difference
    let angleDiff = desiredAngle - this.angle;

    // Normalize to -PI to PI
    angleDiff = ((angleDiff + Math.PI) % (2 * Math.PI)) - Math.PI;

    // Apply skill factor - better skills turn more sharply but also more precisely
    const skillFactor = this.skillLevel;
    const maxTurn = 0.05 * (0.5 + skillFactor * 1.5); // radians per frame

    // AI turn decision
    let direction = 0;
    if (angleDiff > 0.1) {
      direction = -1; // turn left
    } else if (angleDiff < -0.1) {
      direction = 1; // turn right
    }

    // Clamp to max turn
    if (direction !== 0) {
      direction = Math.sign(direction) * Math.min(Math.abs(direction), maxTurn / Math.abs(direction));
    }

    return direction;
  }

  /**
   * Calculate throttle (accelerate/brake) based on rubber-banding.
   * @param {Object} worldState - Current world state
   * @returns {{accelerate: boolean, brake: boolean}}
   */
  calculateThrottle(worldState) {
    // Target speed based on position and rubber-banding
    const { player } = worldState;
    const distanceToPlayer = Math.hypot(player.x - this.x, player.y - this.y);

    // Base target speed decreases with distance from player (rubber-band)
    let baseTargetSpeed = AI.maxSpeed * this.skillLevel;

    // If far behind player, speed up; if far ahead, slow down
    if (distanceToPlayer > 400) {
      // Far behind - speed up
      baseTargetSpeed += AI.rubberBandStrength * 50;
    } else if (distanceToPlayer < 200) {
      // Close to player - may slow down slightly
      baseTargetSpeed -= AI.rubberBandStrength * 20;
    }

    // Clamp to reasonable range
    baseTargetSpeed = Math.max(50, Math.min(baseTargetSpeed, AI.maxSpeed));

    // Smoothly accelerate/braketoward target
    if (this.speed < baseTargetSpeed) {
      this.targetSpeed = baseTargetSpeed;
      return { accelerate: true, brake: false };
    } else if (this.speed > baseTargetSpeed) {
      this.targetSpeed = baseTargetSpeed;
      return { accelerate: false, brake: true };
    }

    this.targetSpeed = baseTargetSpeed;
    return { accelerate: false, brake: false };
  }

  /**
   * Determine if AI should drift.
   * @param {Object} worldState - Current world state
   * @returns {boolean} - true if AI should drift
   */
  shouldDrift(worldState) {
    // AI drifts less frequently than player
    // Drift on curves when going fast enough
    const lookAhead = 150;
    const lookX = this.x + Math.sin(this.angle) * lookAhead;
    const lookY = this.y + Math.cos(this.angle) * lookAhead;

    // Check if we're entering a curve by looking at upcoming direction
    const aheadX = this.x + Math.sin(this.angle) * 200;
    const aheadY = this.y + Math.cos(this.angle) * 200;

    // Simple curve detection - if the road bends significantly ahead
    const curveFactor = Math.abs(Math.sin(worldState.cameraAngle || 0)) % 1;

    // AI drifts rarely - only when skill is high and speed is high
    if (this.speed > 200 && curveFactor > 0.7 && Math.random() < 0.1 * this.skillLevel) {
      this.isDrifting = true;
      this.driftTime = 0;
      return true;
    }

    // Limit drift time
    if (this.isDrifting && this.driftTime > 1.5) {
      this.releaseAIDrift();
      return false;
    }

    return false;
  }

  /**
   * Release AI drift with mini-turbo.
   */
  releaseAIDrift() {
    this.isDrifting = false;
    this.driftTime = 0;
    if (this.miniTurboReady) {
      this.speed += 150; // AI mini-turbo
      this.miniTurboReady = false;
      this.miniTurboCooldown = 2.0;
    }
  }

  /**
   * Update AI kart position and physics.
   * @param {number} dt - Delta time in seconds
   * @param {Object} worldState - Current world state
   */
  update(dt, worldState) {
    // Reduce speed due to drag
    this.speed *= PHYSICS.drag;

    // Apply AI throttle and steering decisions
    const { direction, accelerate, brake } = this.decideActions(worldState);
    this.direction = direction; // Store for angle update

    // Update speed target
    if (accelerate) {
      this.targetSpeed = Math.min(this.speed + AI.acceleration * dt, AI.maxSpeed);
    } else if (brake) {
      this.targetSpeed = Math.max(this.speed - AI.acceleration * dt, 50);
    }

    // Smoothly adjust speed
    if (Math.abs(this.speed - this.targetSpeed) < 20) {
      this.speed = this.targetSpeed;
    } else {
      this.speed += (this.targetSpeed - this.speed) * 0.15;
    }

    // Update angle based on steering
    this.angle += this.direction * this.skillLevel * AI.turnSpeed * dt;

    // Update position
    const dx = Math.sin(this.angle) * this.speed * dt;
    const dy = Math.cos(this.angle) * this.speed * dt;

    this.x += dx;
    this.y += dy;

    // Screen wrap
    if (this.x < 0) this.x = 1280;
    if (this.x > 1280) this.x = 0;
    if (this.y < 0) this.y = 720;
    if (this.y > 720) this.y = 0;

    // Invulnerable fade
    if (this.invulnerable > 0 && Math.floor(this.invulnerable * 10) % 2 === 1) {
      // rendering handles this
    }

    // Spin decay
    if (this.spinTime > 0) {
      this.spinTime -= dt;
      if (this.spinTime <= 0) {
        this.spinTime = 0;
      }
    }

    // Update item timer
    if (this.item && this.itemTimer > 0) {
      this.itemTimer -= dt;
      if (this.itemTimer <= 0) {
        this.useItem();
        this.itemTimer = 3.0;
      }
    }
  }

  /**
   * Activate hit/spin state.
   */
  hit() {
    this.invulnerable = PHYSICS.invulnerableDuration;
    this.spinTime = PHYSICS.spinDuration;
    this.speed = 0;
    this.isDrifting = false;
    this.direction = 0;
  }

  /**
   * Pick up an item.
   * @param {string} itemType - Type of item
   */
  pickItem(itemType) {
    this.item = itemType;
    this.itemTimer = 3.0;
  }

  /**
   * Use the current item.
   */
  useItem() {
    if (!this.item) return;

    // AI items affect player nearby
    switch (this.item) {
      case 'pepper':
        // Reduce player speed nearby
        break;
      case 'bubble':
        // Create temporary shield - other karts collision avoided
        this.invulnerable = 2.0;
        break;
      case 'seeker':
        // Homing behavior toward leader
        break;
      case 'oil':
        // Make player kart slip
        break;
    }

    this.item = null;
  }
}