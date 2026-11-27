/**
 * Identifiant du produit « Supprimer les pubs ».
 * Crée un produit **non consommable** (achat unique) avec exactement cet identifiant :
 *  - Google Play Console → Monétiser → Produits → Produits intégrés à l'application
 *  - App Store Connect → ton app → Achats intégrés → Non consommable
 * Le prix se règle dans chaque console ; l'app affiche celui que la boutique renvoie.
 */
export const REMOVE_ADS_SKU = 'quizzit_remove_ads';
