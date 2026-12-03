import { createClient } from '@supabase/supabase-js';

/**
 * Client Supabase.
 *
 * Les variables sont lues depuis le fichier `.env` à la racine du projet.
 * Avec Vite, elles DOIVENT commencer par `VITE_` pour être exposées au navigateur.
 * Après toute modification de `.env`, redémarrer `npm run dev`.
 */
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

// On évite de planter au démarrage si le fichier .env contient encore les valeurs d'exemple.
export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    !supabaseUrl.includes('VOTRE-PROJET') &&
    !supabaseAnonKey.includes('VOTRE_CLE')
);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

if (!isSupabaseConfigured) {
  console.info(
    '[Supabase] Variables .env non configurées : l’application fonctionne en local (localStorage).'
  );
}
