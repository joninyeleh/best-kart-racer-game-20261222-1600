/**
 * Item system for the kart racer.
 * Position-weighted roll, item pickup/spawning logic, and item effects.
 */

import { PHYSICS, GAME, HUD } from './config.js';

/**
 * Item types available in the game.
 */
export const ITEM_TYPES = {
  PEPPER_BOOST: 'pepper_boost',
  BUBBLE_SHIELD: 'bubble_shield',
  EMBER_SEEKER: 'ember_seeker',
  OIL_SLICK: 'oil_slick',
  NITRO: 'nitro',
  NONE: 'none'
};

/**
 * Item roll based on player position (weighted probabilities).
 * The further back the player is, the higher chance of getting a helpful item.
 * @param {number} position - Player's current position (1 = first place)
 * @param {number} totalKarts - Total number of karts in the race
 * @returns {string} The item type rolled
 */
export function rollItemByPosition(position, totalKarts) {
  // Weight depends on position: farther back = more likely to get good items
  let weightSum = 0;
  const weights = [];

  for (let i = 1; i <= totalKarts; i++) {
    // Base weight decreases with position, but gives better items when behind
    const backFactor = Math.max(0, totalKarts - i + 1) / totalKarts;
    const positionFactor = Math.max(0, totalKarts - position + 1) / totalKarts;

    // Weight is higher when player is further back
    let weight;
    if (i === position) {
      // Same position - moderate weight
      weight = 1.0 + positionFactor * 0.5;
    } else if (i > position) {
      // Behind player - higher weight for items
      weight = 1.5 + positionFactor * 0.5;
    } else {
      // Ahead of player - lower weight
      weight = 0.5 + positionFactor * 0.2;
    }
    weights.push(weight);
    weightSum += weight;
  }

  // Normalized roll
  const roll = Math.random() * weightSum;
  let cumulative = 0;

  for (let i = 0; i < weights.length; i++) {
    cumulative += weights[i];
    if (roll <= cumulative) {
      // Map index to item type - position weighted roll
      return getItemForIndex(i, position, totalKarts);
    }
  }

  // Fallback
  return ITEM_TYPES.NONE;
}

/**
 * Map array index to item type based on position-weighted logic.
 * @param {number} index - Array index
 * @param {number} position - Player's position
 * @param {number} totalKarts - Total karts
 * @returns {string} Item type
 */
function getItemForIndex(index, position, totalKarts) {
  // Position-weighted item distribution
  // First-place gets items biased toward Nitro and Pepper Boost
  // Last-place gets items biased toward Bubble Shield and Ember Seeker

  const isFirst = position <= 1;
  const isLast = position >= totalKarts;

  // Define item pools for different positions
  let itemChoices;

  if (isFirst) {
    // Leader: bias toward speed/nitro items
    itemChoices = [
      ITEM_TYPES.NITRO,
      ITEM_TYPES.PEPPER_BOOST,
      ITEM_TYPES.NITRO,
      ITEM_TYPES.PEPPER_BOOST,
      ITEM_TYPES.BUBBLE_SHIELD,
      ITEM_TYPES.NONE
    ];
  } else if (isLast) {
    // Last place: bias toward protective/recovery items
    itemChoices = [
      ITEM_TYPES.EMBER_SEEKER,
      ITEM_TYPES.BUBBLE_SHIELD,
      ITEM_TYPES.PEPPER_BOOST,
      ITEM_TYPES.OIL_SLICK,
      ITEM_TYPES.NITRO,
      ITEM_TYPES.NONE
    ];
  } else {
    // Middle positions: balanced
    itemChoices = [
      ITEM_TYPES.PEPPER_BOOST,
      ITEM_TYPES.BUBBLE_SHIELD,
      ITEM_TYPES.EMBER_SEEKER,
      ITEM_TYPES.OIL_SLICK,
      ITEM_TYPES.NITRO,
      ITEM_TYPES.NONE
    ];
  }

  return itemChoices[index % itemChoices.length];
}

/**
 * Item pick up logic - called when kart drives over an item zone.
 * @param {Object} kart - The kart that picked up the item
 * @param {number} position - Player's position
 * @param {number} totalKarts - Total number of karts
 */
export function pickUpItem(kart, position, totalKarts) {
  const itemType = rollItemByPosition(position, totalKarts);
  kart.item = itemType;
  kart.itemTimer = GAME.itemDuration || 5.0;

  // Visual feedback
  console.log(`Kart ${kart.index} picked up: ${itemType}`);

  return itemType;
}

/**
 * Item use logic - called when player activates the item.
 * @param {Object} kart - The kart using the item
 * @param {Object} worldState - Current world state
 * @returns {Object} Effects of item usage
 */
export function useItem(kart, worldState) {
  if (!kart.item || kart.item === ITEM_TYPES.NONE) {
    return { success: false, message: 'No item to use' };
  }

  const itemType = kart.item;
  let effects = { success: true };

  switch (itemType) {
    case ITEM_TYPES.PEPPER_BOOST:
      // Speed boost for 2 seconds
      kart.speed += PHYSICS.pepperBoostSpeed || 300;
      kart.itemTimer = 0; // Consume immediately
      effects.message = 'Pepper Boost activated!';
      break;

    case ITEM_TYPES.BUBBLE_SHIELD:
      // Temporary invulnerability
      kart.invulnerable = (kart.invulnerable || 0) + (PHYSICS.bubbleShieldDuration || 3.0);
      effects.message = 'Bubble Shield activated!';
      break;

    case ITEM_TYPES.EMBER_SEEKER:
      // Seek nearest AI kart and speed toward it
      if (worldState.aiKarts && worldState.aiKarts.length > 0) {
        const nearest = findNearestAI(kart, worldState.aiKarts);
        if (nearest) {
          // Set direction toward nearest AI
          const dx = nearest.x - kart.x;
          const dy = nearest.y - kart.y;
          kart.angle = Math.atan2(dy, dx);
          kart.speed += 100;
        }
      }
      effects.message = 'Ember Seeker activated!';
      break;

    case ITEM_TYPES.OIL_SLICK:
      // Place oil slick behind the kart to slow others
      if (!kart.oilSlickPlaced) {
        kart.oilSlickPlaced = true;
        kart.oilSlickTimer = 5.0;
        effects.message = 'Oil Slick placed!';
      }
      break;

    case ITEM_TYPES.NITRO:
      // Nitro boost
      kart.speed += PHYSICS.nitroSpeed || 500;
      kart.itemTimer = 0;
      effects.message = 'Nitro activated!';
      break;
  }

  kart.item = ITEM_TYPES.NONE; // Clear item after use
  return effects;
}

/**
 * Find the nearest AI kart to the given kart.
 * @param {Object} kart - The reference kart
 * @param {Array} aiKarts - Array of AI karts
 * @returns {Object|null} The nearest AI kart or null
 */
function findNearestAI(kart, aiKarts) {
  let nearest = null;
  let minDistance = Infinity;

  for (const aiKart of aiKarts) {
    const distance = Math.hypot(aiKart.x - kart.x, aiKart.y - kart.y);
    if (distance < minDistance) {
      minDistance = distance;
      nearest = aiKart;
    }
  }

  return nearest;
}

/**
 * Update item timer each frame.
 * @param {Object} kart - The kart with the item
 * @param {number} dt - Delta time in seconds
 */
export function updateItem(kart, dt) {
  if (kart.item && kart.item !== ITEM_TYPES.NONE && kart.itemTimer > 0) {
    kart.itemTimer -= dt;
    if (kart.itemTimer <= 0) {
      // Item expired
      kart.item = ITEM_TYPES.NONE;
      kart.oilSlickPlaced = false;
    }
  }
}

/**
 * Process item effects each frame (e.g., oil slick slowing others).
 * @param {Object} kart - The kart with the item
 * @param {Array} allKarts - All karts in the race
 * @param {number} dt - Delta time in seconds
 */
export function processItemEffects(kart, allKarts, dt) {
  if (!kart.item || kart.item === ITEM_TYPES.NONE) return;

  switch (kart.item) {
    case ITEM_TYPES.OIL_SLICK:
      if (kart.oilSlickTimer > 0) {
        kart.oilSlickTimer -= dt;
        // Slow nearby karts
        if (allKarts) {
          for (const otherKart of allKarts) {
            if (otherKart.index !== kart.index && otherKart !== kart) {
              const distance = Math.hypot(otherKart.x - kart.x, otherKart.y - kart.y);
              if (distance < 150 && otherKart.speed > 0) {
                // Apply slowdown proportional to distance
                const slowFactor = 1 - (distance / 150) * 0.5;
                otherKart.speed *= slowFactor;
              }
            }
          }
        }
      }
      if (kart.oilSlickTimer <= 0) {
        kart.oilSlickPlaced = false;
      }
      break;
  }
}