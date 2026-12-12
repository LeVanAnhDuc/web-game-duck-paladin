import Phaser from "phaser";
import { TOKENS } from "../art/tokens";

const FONT_SPECS = [
  `800 24px "${TOKENS.font.display}"`,
  `500 16px "${TOKENS.font.body}"`,
  `700 16px "${TOKENS.font.body}"`,
];
// Characters that force the vietnamese subset to load, not just latin.
const SAMPLE = "Aa Ăăâêôơư Đđ ạảấầẩẫậắằẳẵặẹẻẽếềểễệ";

export class BootScene extends Phaser.Scene {
  constructor() {
    super("Boot");
  }

  create(): void {
    const go = (): void => {
      this.scene.start("Launcher");
    };
    Promise.all(FONT_SPECS.map((spec) => document.fonts.load(spec, SAMPLE)))
      .then(go, go);
  }
}
