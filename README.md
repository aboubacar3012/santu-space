# Santu Space

Application Next.js avec PostgreSQL, Prisma et Better Auth. Les lectures
frontend utilisent TanStack Query ; les composants peuvent utiliser
`src/components/shared/Loader.tsx` pour annoncer un chargement,
éventuellement avec un skeleton.

Les composants de `src/components/` sont regroupés par fonctionnalité
(`posts`, `comments`, `community`, etc.). Les composants transversaux sont
dans `shared`, les primitives d'interface dans `ui` et les fournisseurs
globaux dans `providers`. Les routes restent dans `src/app/`.

Les fonctionnalités « Bientôt » sont visibles en développement uniquement.
Elles sont masquées dans les builds de production, y compris les previews
réalisées avec `next build`.

La page publique `/decouvrir` présente la plateforme sans modifier l'accueil
des communautés. Son formulaire prépare un e-mail vers `contact@santu.io` :
la personne doit ensuite l'envoyer depuis sa propre messagerie. Aucun message
n'est envoyé automatiquement par le site.

## Configuration locale

Créer un seul fichier `.env` à la racine, non suivi par Git :

```dotenv
DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/DATABASE?sslmode=require"
SANTU_COMMUNITY_ID="identifiant-de-la-communaute"
NEXT_PUBLIC_COMMUNITY_ID="identifiant-de-la-communaute"
BETTER_AUTH_URL="http://localhost:3000"
BETTER_AUTH_SECRET="secret-aleatoire-unique-de-32-caracteres-minimum"
```

Les deux identifiants désignent Santu Space, l'unique communauté par défaut ;
ils doivent être identiques et correspondent à une communauté existante.
Générer un secret
aléatoire, par exemple avec `openssl rand -base64 32`, et ne jamais le partager.
Une modification du secret invalide les sessions existantes. Ne pas utiliser
de vraies données de production pour le développement ou les tests.

```bash
npm ci
npx prisma migrate deploy
npm run dev
```

`npm run db:seed` importe les données de démonstration dans une communauté
absente et refuse de remplacer une communauté existante. Les comptes de
démonstration n'ont pas de mot de passe et ne peuvent pas se connecter. Le seed
de production est autorisé seulement avec `SANTU_ALLOW_DEMO_SEED=1` ; ne pas
laisser cette variable activée dans Vercel.

Pour créer le premier administrateur, définir temporairement
`SANTU_BOOTSTRAP_PASSWORD` dans `.env`, lancer
`npm run admin:create -- ADMIN_EMAIL`, puis supprimer cette variable.
La commande refuse de modifier un compte existant.

## Déploiement Vercel

1. Utiliser une base PostgreSQL de production dédiée, avec TLS, sauvegardes et
   une stratégie de restauration vérifiée. Prévoir une connexion adaptée aux
   fonctions serverless ; les migrations peuvent nécessiter une connexion directe.
2. Configurer les cinq variables ci-dessus dans les paramètres Vercel pour
   chaque environnement. `BETTER_AUTH_URL` doit être l'origine HTTPS exacte,
   sans chemin ni barre finale, et le secret doit être différent de celui des
   autres environnements. `NEXT_PUBLIC_COMMUNITY_ID` est intégré au bundle au
   moment du build : redéployer après toute modification.
3. Appliquer `npx prisma migrate deploy` avec les variables de la base ciblée
   avant le déploiement. Ne pas utiliser `prisma db push` en production.
   Si les données de démonstration sont souhaitées, lancer explicitement
   `SANTU_ALLOW_DEMO_SEED=1 npm run db:seed` avec les variables de production
   chargées, puis créer l'administrateur. Ces commandes écrivent dans la base :
   vérifier leur cible avant exécution.
4. Déployer, puis vérifier connexion, déconnexion, droits, publication,
   commentaires et expiration des sessions. Les URLs de prévisualisation doivent
   avoir leur propre `BETTER_AUTH_URL` et leur propre base ; une origine unique
   ne couvre pas automatiquement les URLs de preview variables.

En production et preview Vercel, le limiteur d'authentification utilise
`x-vercel-forwarded-for` fourni par Vercel. Ne pas réutiliser cette confiance
sur un serveur directement accessible ou un autre hébergeur. En local, le
limiteur utilise un compteur partagé par route. Surveiller les limites,
configurer les protections Vercel et vérifier le comportement sous charge.

L'inscription est publique, sans vérification d'e-mail ni récupération de mot
de passe. La création du compte et son rattachement à la communauté sont
effectués dans la même transaction.
Les adresses des profils sont enregistrées en minuscules. Les comptes existants
dont l'adresse contient des majuscules doivent être corrigés par un
administrateur après vérification des éventuels doublons, avant reconnexion.
Ces limitations doivent être acceptées ou corrigées avant ouverture au public.
Prisma 6 conserve des alertes de dépendances dans son outil de configuration ;
prévoir sa migration majeure et une revue de sécurité avant mise en production.
Les secrets ou chaînes de connexion déjà exposés doivent être remplacés.

Les brouillons sont conservés dans le stockage local du navigateur, par compte
et communauté, jusqu'à publication ou suppression. Ils restent sur l'appareil
après déconnexion : éviter les appareils partagés pour les contenus sensibles.
Les clés de reprise sont conservées en base tant que le compte existe afin
d'éviter les doublons, même après suppression d'un contenu. La présence indique
une activité au cours des cinq dernières minutes, et non une connexion garantie.
Le sélecteur propose uniquement les communautés dont le compte est membre.

Les nouveaux comptes rejoignent immédiatement la communauté Santu Space
configurée. Les demandes antérieures en attente restent à valider. Chaque rôle
appartient à une adhésion : une personne peut donc être administratrice dans
une communauté et simple membre dans une autre.

Un administrateur peut rechercher les membres actifs de Santu Space et les
inviter dans sa communauté avec un rôle. La personne accepte ou refuse depuis
les notifications ; l'adhésion n'est créée qu'après acceptation. Une invitation
en attente reste valable jusqu'à sa réponse, même si son auteur change de rôle.
Il peut aussi générer dans les informations générales un lien réutilisable
pendant sept jours : les utilisateurs connectés membres de Santu Space envoient
une demande d'adhésion comme membre, que l'administrateur doit valider. Un
nouveau lien invalide le précédent ; le lien n'est affiché qu'à sa création.
Le logo de la communauté est modifiable par un administrateur et stocké en
base (PNG, JPEG ou WebP, 1 Mo maximum).
Dans l'espace administrateur, les membres peuvent être approuvés, retirés ou changer de rôle.
La suppression de modération d'une publication ou d'un commentaire exige un
signalement en attente visant ce contenu ; les auteurs peuvent toujours
supprimer leurs propres contenus. La suppression d'une publication entraîne celle
de ses commentaires, et celle d'un commentaire entraîne celle de ses réponses.

## Téléversement de fichiers (AWS S3)

Les fichiers (logo de communauté, pièces jointes des publications) sont envoyés **directement du navigateur vers S3** avec un POST présigné : l'API ne reçoit jamais le fichier. Le composant réutilisable est `src/components/shared/SecureUpload.tsx`.

Sécurité : l'autorisation expire après 5 min et signe le type et la taille maximale (logo 1 Mo, images 5 Mo, documents 10 Mo) ; la clé contient la communauté et l'utilisateur ; après l'envoi, le serveur vérifie la taille, le type et l'en-tête réel du fichier avant de l'enregistrer ; le téléchargement passe par une URL présignée de 5 min derrière une session de membre.

Variables d'environnement : `AWS_REGION`, `UPLOAD_IMAGE_BUCKET`, `UPLOAD_DOCUMENT_BUCKET`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`. Sur Vercel, certains noms `AWS_*` peuvent être réservés : à vérifier.

À configurer côté AWS :

- bloquer tout accès public sur les deux buckets ;
- CORS : autoriser `POST` (et `GET`) depuis l'origine de l'application, en-têtes `*` ;
- IAM minimal : `s3:PutObject` et `s3:GetObject` sur les deux buckets (la vérification lit l'objet, `s3:ListBucket` est utile pour distinguer « introuvable ») ;
- règle de cycle de vie pour supprimer les objets envoyés mais jamais publiés.

Appliquer la migration : `npx prisma migrate deploy`. Les anciens logos stockés en base restent servis en repli.

## Application installable

Santu Space peut être ajouté à l'écran d'accueil depuis le menu du navigateur.
Sur iOS, utiliser « Partager » puis « Sur l'écran d'accueil ». L'installation
nécessite HTTPS (ou localhost). Après une première visite en ligne, une page
hors ligne s'affiche si une navigation échoue. Les publications, sessions et
réponses API ne sont pas mises en cache par le service worker ; leur accès et
l'authentification nécessitent une connexion. Les brouillons restent locaux.
Les notifications push ne sont pas activées. Le service worker est enregistré
uniquement en production.

## Vérification

Les tests unitaires sont dans `tests/unit/` et les tests d'intégration dans
`tests/integration/`. `npm test` exécute uniquement les tests unitaires.
Ils couvrent notamment les validations, les erreurs API, les brouillons, les
logos, la reprise des créations et certains droits de modération. Ils utilisent
des simulations et ne remplacent pas les tests d'intégration ni les vérifications
dans un navigateur.

```bash
npm run lint
npm run test:unit
npm run build
node --env-file=.env --import tsx --test tests/integration/database.test.ts
node --env-file=.env --import tsx --test tests/integration/admin.test.ts
```

Les tests d'intégration écrivent puis suppriment des données temporaires : ne les
exécuter que sur une base de test dédiée contenant la communauté initialisée.
