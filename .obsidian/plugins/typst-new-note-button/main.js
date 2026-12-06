const { Notice, Plugin } = require('obsidian');

const NEW_NOTE_BUTTON =
  '[data-type="file-explorer"] .nav-header .nav-action-button[aria-label="New note"]';

module.exports = class TypstNewNoteButton extends Plugin {
  onload() {
    this.addCommand({
      id: 'create-typst-file',
      name: 'Create a Typst file',
      callback: () => void this.createTypstFile(),
    });

    // Capture the File Explorer button before its built-in Markdown handler.
    this.registerDomEvent(document, 'click', (event) => {
      if (!event.target?.closest?.(NEW_NOTE_BUTTON)) return;

      event.preventDefault();
      event.stopImmediatePropagation();
      void this.createTypstFile();
    }, true);
  }

  async createTypstFile() {
    const { fileManager, vault, workspace } = this.app;

    try {
      const folder = fileManager.getNewFileParent(workspace.getActiveFile()?.path ?? '');
      const prefix = folder.isRoot() ? '' : `${folder.path}/`;
      const path = vault.getAvailablePath(`${prefix}Untitled`, 'typ');
      const file = await vault.create(path, '');
      await workspace.getLeaf('tab').openFile(file, { active: true });
    } catch (error) {
      new Notice(`Could not create or open the Typst file: ${error.message}`);
    }
  }
};
