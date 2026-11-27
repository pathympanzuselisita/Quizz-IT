import { Category, Question } from '../types';
import { extraQuestions, Raw } from './questionsExtra';
import { extraQuestions2 } from './questionsExtra2';

// Format compact : [question, bonne réponse, mauvaise 1, mauvaise 2, mauvaise 3]
const base: { id: string; name: string; emoji: string; color: string; items: Raw[] }[] = [
  {
    id: 'culture', name: 'Culture G', emoji: '🧠', color: '#8E44AD',
    items: [
      ['Combien de continents compte-t-on traditionnellement ?', '7', '5', '6', '8'],
      ['Quelle est la langue la plus parlée au monde (locuteurs natifs) ?', 'Le mandarin', "L'anglais", "L'espagnol", "L'hindi"],
      ['Combien de côtés a un hexagone ?', '6', '5', '7', '8'],
      ['Quel est le plus grand océan du monde ?', 'Pacifique', 'Atlantique', 'Indien', 'Arctique'],
      ['Qui a peint la Joconde ?', 'Léonard de Vinci', 'Michel-Ange', 'Raphaël', 'Botticelli'],
      ['Combien de jours compte une année bissextile ?', '366', '365', '364', '367'],
      ['Quelle est la monnaie du Japon ?', 'Le yen', 'Le won', 'Le yuan', 'Le baht'],
      ["Quel animal est le symbole de la WWF ?", 'Le panda', 'Le tigre', "L'éléphant", 'Le koala'],
    ],
  },
  {
    id: 'geo', name: 'Géographie', emoji: '🌍', color: '#16A085',
    items: [
      ["Quelle est la capitale de l'Australie ?", 'Canberra', 'Sydney', 'Melbourne', 'Perth'],
      ['Quel est le plus long fleuve de France ?', 'La Loire', 'La Seine', 'Le Rhône', 'La Garonne'],
      ['Quel pays a la plus grande superficie ?', 'La Russie', 'Le Canada', 'La Chine', 'Les États-Unis'],
      ['Quelle est la capitale du Canada ?', 'Ottawa', 'Toronto', 'Montréal', 'Vancouver'],
      ['Sur quel continent se trouve le Kenya ?', 'Afrique', 'Asie', 'Amérique du Sud', 'Océanie'],
      ['Quel est le plus haut sommet du monde ?', "L'Everest", 'Le K2', 'Le Mont Blanc', 'Le Kilimandjaro'],
      ['Quelle est la capitale du Maroc ?', 'Rabat', 'Casablanca', 'Marrakech', 'Fès'],
      ['Quel désert est le plus grand désert chaud du monde ?', 'Le Sahara', 'Le Gobi', "L'Atacama", 'Le Kalahari'],
    ],
  },
  {
    id: 'histoire', name: 'Histoire', emoji: '🏛️', color: '#C0392B',
    items: [
      ['En quelle année a eu lieu la prise de la Bastille ?', '1789', '1792', '1776', '1815'],
      ["Qui était le premier empereur des Français ?", 'Napoléon Ier', 'Louis XIV', 'Charlemagne', 'Napoléon III'],
      ['En quelle année le mur de Berlin est-il tombé ?', '1989', '1991', '1985', '1961'],
      ['Quelle civilisation a construit les pyramides de Gizeh ?', 'Les Égyptiens', 'Les Romains', 'Les Mayas', 'Les Grecs'],
      ["En quelle année l'homme a-t-il marché sur la Lune pour la première fois ?", '1969', '1965', '1972', '1959'],
      ['Quel roi était surnommé le « Roi-Soleil » ?', 'Louis XIV', 'Louis XVI', 'François Ier', 'Henri IV'],
      ['En quelle année a pris fin la Seconde Guerre mondiale ?', '1945', '1944', '1946', '1918'],
      ["Qui a découvert l'Amérique en 1492 ?", 'Christophe Colomb', 'Vasco de Gama', 'Magellan', 'Amerigo Vespucci'],
    ],
  },
  {
    id: 'sciences', name: 'Sciences', emoji: '🔬', color: '#2980B9',
    items: [
      ["Quel est le symbole chimique de l'or ?", 'Au', 'Or', 'Ag', 'Go'],
      ['Quelle planète est la plus proche du Soleil ?', 'Mercure', 'Vénus', 'Mars', 'Terre'],
      ['Combien d’os compte le corps humain adulte ?', '206', '186', '226', '256'],
      ["Quelle est la formule chimique de l'eau ?", 'H₂O', 'CO₂', 'O₂', 'H₂O₂'],
      ['Quelle est la plus grande planète du système solaire ?', 'Jupiter', 'Saturne', 'Neptune', 'Uranus'],
      ['À quelle température l’eau bout-elle (au niveau de la mer) ?', '100 °C', '90 °C', '120 °C', '80 °C'],
      ['Quel organe pompe le sang dans le corps ?', 'Le cœur', 'Le foie', 'Les poumons', 'Les reins'],
      ['Quel gaz les plantes absorbent-elles pour la photosynthèse ?', 'Le dioxyde de carbone', "L'oxygène", "L'azote", "L'hélium"],
    ],
  },
  {
    id: 'sport', name: 'Sport', emoji: '⚽', color: '#27AE60',
    items: [
      ['Combien de joueurs compte une équipe de football sur le terrain ?', '11', '10', '9', '12'],
      ['Quel pays a remporté la Coupe du monde de football 2018 ?', 'La France', 'La Croatie', "L'Allemagne", 'Le Brésil'],
      ['Dans quel sport utilise-t-on un volant ?', 'Le badminton', 'Le tennis', 'Le squash', 'Le ping-pong'],
      ['Combien de joueurs par équipe sur le terrain au basket ?', '5', '6', '4', '7'],
      ['Quel tournoi du Grand Chelem se joue sur terre battue ?', 'Roland-Garros', 'Wimbledon', "L'US Open", "L'Open d'Australie"],
      ['Tous les combien d’années ont lieu les Jeux olympiques d’été ?', '4 ans', '2 ans', '3 ans', '5 ans'],
      ['Quelle couleur porte le leader du Tour de France ?', 'Jaune', 'Vert', 'Blanc', 'Rouge'],
      ['Combien de joueurs par équipe sur le terrain au rugby à XV ?', '15', '13', '11', '7'],
    ],
  },
  {
    id: 'cinema', name: 'Cinéma', emoji: '🎬', color: '#D35400',
    items: [
      ['Qui a réalisé « Titanic » (1997) ?', 'James Cameron', 'Steven Spielberg', 'Ridley Scott', 'Christopher Nolan'],
      ['Dans quelle ville se déroule le festival de cinéma le plus célèbre de France ?', 'Cannes', 'Paris', 'Deauville', 'Nice'],
      ['Comment s’appelle le sorcier héros de la saga de J.K. Rowling ?', 'Harry Potter', 'Gandalf', 'Merlin', 'Ron Weasley'],
      ['Quel studio a produit « Toy Story » ?', 'Pixar', 'DreamWorks', 'Illumination', 'Ghibli'],
      ['Quel est le nom du lion dans « Le Roi Lion » ?', 'Simba', 'Nala', 'Scar', 'Mufasa'],
      ['Qui a réalisé « Le Voyage de Chihiro » ?', 'Hayao Miyazaki', 'Isao Takahata', 'Makoto Shinkai', 'Mamoru Hosoda'],
      ['Comment s’appelle la récompense principale du cinéma américain ?', "L'Oscar", 'Le César', 'La Palme d’or', "L'Ours d'or"],
      ['Dans « Star Wars », qui est le père de Luke Skywalker ?', 'Dark Vador', 'Obi-Wan Kenobi', 'Yoda', 'Han Solo'],
    ],
  },
  {
    id: 'musique', name: 'Musique', emoji: '🎵', color: '#E91E63',
    items: [
      ['Combien de cordes a une guitare classique ?', '6', '4', '5', '7'],
      ['Quel groupe a chanté « Bohemian Rhapsody » ?', 'Queen', 'The Beatles', 'ABBA', 'Pink Floyd'],
      ['Qui est surnommé le « King of Pop » ?', 'Michael Jackson', 'Elvis Presley', 'Prince', 'Justin Timberlake'],
      ['Combien de notes compte la gamme de do majeur (sans répéter le do) ?', '7', '8', '6', '12'],
      ['De quel pays vient le groupe ABBA ?', 'La Suède', 'La Norvège', 'Le Danemark', 'La Finlande'],
      ['Quel compositeur est devenu sourd ?', 'Beethoven', 'Mozart', 'Bach', 'Chopin'],
      ['Quel instrument possède 88 touches ?', 'Le piano', "L'orgue", 'Le clavecin', "L'accordéon"],
      ['Qui a chanté « La Vie en rose » ?', 'Édith Piaf', 'Dalida', 'Barbara', 'Juliette Gréco'],
    ],
  },
  {
    id: 'jeux', name: 'Jeux vidéo', emoji: '🎮', color: '#34495E',
    items: [
      ['Quelle entreprise a créé la console PlayStation ?', 'Sony', 'Nintendo', 'Microsoft', 'Sega'],
      ['Quel est le métier de Mario ?', 'Plombier', 'Menuisier', 'Électricien', 'Cuisinier'],
      ['Dans « Minecraft », quel monstre explose ?', 'Le Creeper', 'Le Zombie', "L'Enderman", 'Le Squelette'],
      ['Quel Pokémon est le compagnon de Sacha ?', 'Pikachu', 'Salamèche', 'Évoli', 'Carapuce'],
      ['Comment s’appelle la princesse de la série « The Legend of Zelda » ?', 'Zelda', 'Peach', 'Daisy', 'Rosalina'],
      ['Quel jeu de construction est célèbre pour ses blocs cubiques ?', 'Minecraft', 'Roblox', 'Fortnite', 'Terraria'],
      ['Quelle entreprise a créé la console Xbox ?', 'Microsoft', 'Sony', 'Nintendo', 'Apple'],
      ['Dans « Tetris », que fait-on avec les pièces ?', 'Compléter des lignes', 'Les manger', 'Les lancer', 'Les colorier'],
    ],
  },
];

// Fusion des questions de base et des questions supplémentaires
const raw = base.map((c) => ({ ...c, items: [...c.items, ...(extraQuestions[c.id] ?? []), ...(extraQuestions2[c.id] ?? [])] }));

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function toQuestion([q, good, ...bad]: Raw): Question {
  const answers = shuffle([good, ...bad]) as Question['answers'];
  return { q, answers, correct: answers.indexOf(good) };
}

export const categories: Category[] = raw.map((c) => ({
  id: c.id,
  name: c.name,
  emoji: c.emoji,
  color: c.color,
  questions: c.items.map(toQuestion),
}));

export const MIX_ID = 'mix';

export function getCategory(id: string): Category {
  if (id === MIX_ID) {
    return { id: MIX_ID, name: 'Mix', emoji: '🎲', color: '#F39C12', questions: [] };
  }
  return categories.find((c) => c.id === id) ?? categories[0];
}

/** Tire `n` questions au hasard (réponses mélangées à chaque partie). */
export function drawQuestions(categoryId: string, n: number): Question[] {
  const pool = categoryId === MIX_ID ? raw.flatMap((c) => c.items) : raw.find((c) => c.id === categoryId)?.items ?? [];
  return shuffle(pool).slice(0, n).map(toQuestion);
}
