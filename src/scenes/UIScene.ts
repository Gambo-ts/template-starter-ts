import Phaser from "phaser";
import * as utils from "../utils";

export default class UIScene extends Phaser.Scene {
  private currentGameSceneKey: string | null;
  private uiContainer: Phaser.GameObjects.DOMElement | null;
  private healthChangedHandler?: (percent: number) => void;

  constructor() {
    super({
      key: "UIScene",
    });
    this.currentGameSceneKey = null;
    this.uiContainer = null;
  }

  init(data: { gameSceneKey?: string }) {
    // Receive current game scene key
    this.currentGameSceneKey = data.gameSceneKey || null;
  }

  create(): void {
    this.createDOMUI();
    this.setupListeners();

    this.events.once("shutdown", () => {
      this.cleanupListeners();
    });
  }

  createDOMUI(): void {
    const uiHTML = `
      <div id="hud-container" class="fixed top-0 left-0 w-full pointer-events-none z-[900] font-retro p-4">
        <div class="flex flex-col gap-1">
          <span class="text-white text-sm font-bold" style="text-shadow: 2px 2px 0px #000000;">HEALTH</span>
          <div class="w-64 h-6 bg-black bg-opacity-60 border-2 border-white rounded">
            <div id="health-fill" class="h-full bg-red-500 rounded" style="width: 100%; transition: width 0.2s ease-out;"></div>
          </div>
        </div>
      </div>
    `;

    // IMPORTANT: always use utils.initUIDom instead of add.dom/createFromHTML directly
    this.uiContainer = utils.initUIDom(this, uiHTML);
  }

  setupListeners(): void {
    if (!this.currentGameSceneKey) {
      console.error("UIScene: no gameSceneKey provided via init()");
      return;
    }

    const gameScene = this.scene.get(this.currentGameSceneKey);
    if (!gameScene) {
      console.error(`UIScene: game scene not found: ${this.currentGameSceneKey}`);
      return;
    }

    this.healthChangedHandler = (percent: number) => this.updateHealthBar(percent);
    gameScene.events.on("player-health-changed", this.healthChangedHandler);
  }

  updateHealthBar(percent: number): void {
    const clamped = Phaser.Math.Clamp(percent, 0, 100);
    const fill = this.uiContainer?.node?.querySelector("#health-fill") as HTMLElement | null;
    if (fill) {
      fill.style.width = `${clamped}%`;
    }
  }

  cleanupListeners(): void {
    if (this.currentGameSceneKey && this.healthChangedHandler) {
      const gameScene = this.scene.get(this.currentGameSceneKey);
      gameScene?.events.off("player-health-changed", this.healthChangedHandler);
    }
  }
}
