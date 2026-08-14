import Phaser from "phaser";
import * as utils from "../utils";
import { LevelManager } from "../LevelManager";

export default class Level1Scene extends Phaser.Scene {
  private player!: Phaser.Physics.Arcade.Sprite;
  private meleeTrigger!: Phaser.GameObjects.Zone & { owner?: any };
  private facingDirection: "left" | "right" | "up" | "down" = "right";
  private isLevelEnding: boolean = false;

  // Referenced by VictoryUIScene / GameOverUIScene to stop music on transition
  backgroundMusic?: Phaser.Sound.BaseSound;

  private map!: Phaser.Tilemaps.Tilemap;
  private groundLayer!: Phaser.Tilemaps.TilemapLayer;

  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keysWASD!: {
    W: Phaser.Input.Keyboard.Key;
    A: Phaser.Input.Keyboard.Key;
    S: Phaser.Input.Keyboard.Key;
    D: Phaser.Input.Keyboard.Key;
  };

  private readonly moveSpeed = 240;
  private readonly jumpVelocity = 520;
  private readonly maxHealth = 100;
  private health = 100;
  private goalZone!: Phaser.GameObjects.Zone;

  constructor() {
    super("Level1Scene");
  }

  init(): void {
    this.isLevelEnding = false;
    this.health = this.maxHealth;
  }

  create(): void {
    this.buildLevel();
    this.createAnimations();
    this.createPlayer();
    this.setupCamera();
    this.createGoalZone();
    this.setupInput();

    // Launch the shared HUD, tell it which game scene to listen to
    this.scene.launch("UIScene", { gameSceneKey: "Level1Scene" });

    // Publish the starting health so the HUD can render it
    this.events.emit("player-health-changed", this.health);

    this.events.once("shutdown", () => {
      this.cleanup();
    });
  }

  update(): void {
    if (this.isLevelEnding || !this.map) return;

    this.handleMovement();

    utils.updateMeleeTrigger(
      this.player,
      this.meleeTrigger,
      this.facingDirection,
      60,
      40
    );

    // Fall out of bounds -> death
    if (this.player.y > this.map.heightInPixels + 64) {
      this.onPlayerDeath();
    }
  }

  private buildLevel(): void {
    const map = this.make.tilemap({ key: "mario_level_1" });
    const tileset = map.addTilesetImage(
      "mario_ground_tileset",
      "mario_ground_tileset"
    );

    if (!tileset) {
      console.error("Failed to load tileset: mario_ground_tileset");
      return;
    }

    // NOTE: layer name must match the layer name inside mario_level_1.json
    const groundLayer = map.createLayer("Ground", tileset, 0, 0);
    if (!groundLayer) {
      console.error("Failed to create layer: Ground");
      return;
    }

    groundLayer.setCollisionByProperty({ collides: true });
    this.groundLayer = groundLayer;
    this.map = map;
  }

  // Build animations from animations.json (loaded via the asset pack)
  private createAnimations(): void {
    const data = this.cache.json.get("animations");
    if (!data || !Array.isArray(data.anims)) {
      console.error("animations.json is not loaded or has no 'anims' key");
      return;
    }

    data.anims.forEach((cfg: any) => {
      if (this.anims.exists(cfg.key)) return;
      this.anims.create({
        key: cfg.key,
        frames: (cfg.frames || []).map((f: any) => ({
          key: f.key,
          duration: f.duration,
        })),
        repeat: cfg.repeat,
      });
    });
  }

  private createPlayer(): void {
    this.physics.world.gravity.y = 900;

    this.player = this.physics.add.sprite(100, 100, "gundam_idle_frame1");

    // IMPORTANT: always use initScale instead of setScale/setDisplaySize directly
    utils.initScale(this.player, { x: 0.5, y: 1.0 }, undefined, 96);

    this.player.anims.play("gundam_idle_anim", true);
    // IMPORTANT: reset origin/offset after playing any animation
    utils.resetOriginAndOffset(this.player, this.facingDirection);

    // Melee attack hitbox that follows the player
    this.meleeTrigger = utils.createTrigger(
      this,
      this.player,
      this.player.x,
      this.player.y,
      40,
      40
    );

    // IMPORTANT: use utils.addCollider instead of physics.add.collider directly,
    // since groundLayer is a tilemap layer and Phaser's native callback arg
    // order flips in that case
    utils.addCollider(this, this.player, this.groundLayer);
  }

  private setupCamera(): void {
    this.cameras.main.setBounds(
      0,
      0,
      this.map.widthInPixels,
      this.map.heightInPixels
    );
    this.physics.world.setBounds(
      0,
      0,
      this.map.widthInPixels,
      this.map.heightInPixels
    );
    this.cameras.main.startFollow(this.player, true);
  }

  private setupInput(): void {
    this.cursors = this.input.keyboard.createCursorKeys();
    this.keysWASD = this.input.keyboard.addKeys(
      "W,A,S,D"
    ) as unknown as Level1Scene["keysWASD"];
  }

  private handleMovement(): void {
    const left = this.cursors.left.isDown || this.keysWASD.A.isDown;
    const right = this.cursors.right.isDown || this.keysWASD.D.isDown;
    const jump =
      this.cursors.space.isDown ||
      this.cursors.up.isDown ||
      this.keysWASD.W.isDown;

    const body = this.player.body as Phaser.Physics.Arcade.Body;

    if (left) {
      body.setVelocityX(-this.moveSpeed);
      this.setFacing("left");
    } else if (right) {
      body.setVelocityX(this.moveSpeed);
      this.setFacing("right");
    } else {
      body.setVelocityX(0);
    }

    if (jump && body.blocked.down) {
      body.setVelocityY(-this.jumpVelocity);
    }
  }

  private setFacing(dir: "left" | "right" | "up" | "down"): void {
    if (this.facingDirection === dir) return;
    this.facingDirection = dir;
    utils.resetOriginAndOffset(this.player, dir);
  }

  // A tall trigger zone covering the right edge of the map, so reaching the
  // end of the level completes it regardless of the ground height.
  private createGoalZone(): void {
    this.goalZone = this.physics.add.zone(
      this.map.widthInPixels - 48,
      this.map.heightInPixels / 2,
      96,
      this.map.heightInPixels
    );
    (this.goalZone.body as Phaser.Physics.Arcade.StaticBody).setImmovable(true);

    utils.addOverlap(this, this.player, this.goalZone, () => {
      this.onLevelComplete();
    });
  }

  // Call this when the player takes damage (health events power the HUD bar)
  private damagePlayer(amount: number): void {
    if (this.isLevelEnding) return;
    this.health = Math.max(0, this.health - amount);
    this.events.emit("player-health-changed", this.health);
    if (this.health <= 0) {
      this.onPlayerDeath();
    }
  }

  // Call this when the level's win condition is met (e.g. reached the goal,
  // all enemies defeated)
  private onLevelComplete(): void {
    if (this.isLevelEnding) return;
    this.isLevelEnding = true;

    if (this.backgroundMusic) {
      this.backgroundMusic.stop();
    }

    if (LevelManager.isLastLevel("Level1Scene")) {
      this.scene.start("GameCompleteUIScene", { currentLevelKey: "Level1Scene" });
    } else {
      this.scene.start("VictoryUIScene", { currentLevelKey: "Level1Scene" });
    }
  }

  // Call this when the player dies / fails the level
  private onPlayerDeath(): void {
    if (this.isLevelEnding) return;
    this.isLevelEnding = true;

    if (this.backgroundMusic) {
      this.backgroundMusic.stop();
    }

    this.scene.start("GameOverUIScene", { currentLevelKey: "Level1Scene" });
  }

  private cleanup(): void {
    if (this.backgroundMusic) {
      this.backgroundMusic.stop();
    }
  }
}