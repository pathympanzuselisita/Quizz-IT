#!/usr/bin/env node
/**
 * Fabrique la version navigateur du jeu dans docs/jeu/, pour GitHub Pages.
 * Usage : npm run build:pages   puis envoyer sur GitHub (git add docs && git commit && git push).
 *
 * GitHub Pages sert le jeu dans un sous-dossier (…github.io/Quizz-IT/jeu/) : les chemins absolus
 * produits par Expo (/_expo, /assets) sont donc rendus relatifs à la page.
 */
import { execSync } from 'node:child_process';
import { copyFileSync, existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const out = join(root, 'docs', 'jeu');

rmSync(out, { recursive: true, force: true });
const env = { ...process.env };
delete env.EXPO_PUBLIC_FIREBASE_EMULATOR; // la version en ligne utilise le vrai Firebase
delete env.EXPO_PUBLIC_DEMO_STORE;
execSync(`npx expo export --platform web --output-dir "${out}"`, { cwd: root, stdio: 'inherit', env });

// Chemins absolus → relatifs (index.html et bundle JS)
const walk = (dir) => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : [join(dir, f)]));
for (const file of walk(out).filter((f) => /\.(html|js)$/.test(f))) {
  const src = readFileSync(file, 'utf8');
  const fixed = src
    .replaceAll('"/_expo/', '"./_expo/')
    .replaceAll('"/assets/', '"./assets/')
    .replaceAll('"/favicon.ico"', '"./favicon.ico"');
  if (fixed !== src) writeFileSync(file, fixed);
}

// iPhone / Android : « Ajouter à l'écran d'accueil » ouvre le jeu en plein écran avec la bonne icône
copyFileSync(join(root, 'assets', 'icon.png'), join(out, 'icon.png'));
const indexPath = join(out, 'index.html');
writeFileSync(
  indexPath,
  readFileSync(indexPath, 'utf8')
    .replace('<html lang="en">', '<html lang="fr">')
    .replace(
      '</head>',
      [
        '<meta name="theme-color" content="#070C1A">',
        '<meta name="apple-mobile-web-app-capable" content="yes">',
        '<meta name="mobile-web-app-capable" content="yes">',
        '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">',
        '<meta name="apple-mobile-web-app-title" content="Quizz It">',
        '<link rel="apple-touch-icon" href="./icon.png">',
        '</head>',
      ].join('\n'),
    ),
);

// Sans ce fichier, GitHub Pages ignore les dossiers commençant par « _ » (dont _expo)
writeFileSync(join(root, 'docs', '.nojekyll'), '');

if (!existsSync(join(out, '_expo'))) throw new Error('Export incomplet : dossier _expo manquant');
console.log('\n✅ Jeu prêt dans docs/jeu/ — envoie-le sur GitHub pour le mettre en ligne.');
