export function confirmScenarioDeletion(title: string): boolean {
  return window.confirm(
    `Supprimer le scénario « ${title} » ?\n\n` +
      'Il disparaîtra du catalogue et de vos scénarios, et ne pourra plus servir ' +
      'à lancer de nouvelle partie. Les parties déjà en cours pourront continuer.\n\n' +
      'Cette action est définitive.',
  );
}
