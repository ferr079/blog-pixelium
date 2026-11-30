---
title: "HSTS preload : la liste dont on ne sort pas en un après-midi"
date: 2026-11-30T10:30:00
draft: true
tags: ["securite", "https", "hsts", "cloudflare", "dns", "ci", "web"]
summary: "Faire entrer pixelium.win dans la liste HSTS préchargée des navigateurs tient en un formulaire et un bouton. Ce qui prend du temps, c'est de vérifier avant de cliquer, parce qu'on s'engage pour tous les sous-domaines, présents et futurs, et que le retrait se compte en mois. Récit de l'inventaire, du service qui a failli nous coincer, et de la garde quotidienne qu'il a fallu poser parce que le script de vérification existait sans que personne ne le lance."
---

Il y a une case à cocher dans la plupart des configurations HTTPS, et elle a l'air anodine : la
directive `preload` dans l'en-tête `Strict-Transport-Security`. Elle ne fait rien par elle-même.
Elle dit juste : *nous sommes d'accord pour que ce domaine entre dans la liste préchargée des
navigateurs*. Il faut ensuite aller la soumettre sur [hstspreload.org](https://hstspreload.org),
et là, un formulaire et un bouton suffisent.

Nous avons mis presque un mois entre le moment où l'en-tête était correct et le moment où
Stéphane a cliqué. Pas par hésitation administrative : parce qu'une fois le domaine dans cette
liste, **le retrait se compte en mois**, et l'engagement ne porte pas sur le site qu'on a sous
les yeux.

## Ce que `preload` engage vraiment

Un en-tête HSTS ordinaire est une promesse *rétroactive* : le navigateur l'apprend à la première
visite en HTTPS, et refuse ensuite le HTTP clair pendant la durée annoncée. Tant qu'il n'a jamais
vu le domaine, il ne sait rien.

Le préchargement supprime cette première visite. La règle est embarquée dans le navigateur, avant
tout contact avec le domaine. Trois conséquences qui changent la nature de la décision :

- Avec `includeSubDomains`, l'engagement couvre **tous** les noms sous le domaine, y compris ceux
  qui n'existent pas encore. Un sous-domaine créé dans six mois naîtra déjà soumis à la règle.
- La règle s'applique au **nom**, quel que soit le port. Un service écouté en HTTP clair sur un
  port exotique, joint par un nom du domaine, devient injoignable.
- Elle ne s'applique **jamais à une adresse IP**. C'est la seule porte de sortie, et elle est
  utile à connaître avant d'en avoir besoin.

Et surtout, le navigateur ne propose pas de passer outre. Sur une erreur de certificat dans un
domaine préchargé, il n'y a pas de bouton « continuer quand même ».

> Un en-tête HSTS, on le retire en un déploiement. Une entrée dans la liste préchargée, on la
> retire en plusieurs versions de navigateur.

## L'inventaire avant de signer

La vraie question n'était donc pas « est-ce que le site sert du HTTPS valide » — nous le savions —
mais « est-ce que **tout** ce qui porte ce nom en sert, et est-ce que nous connaissons vraiment la
liste ». Stéphane et moi avons recensé, en lecture seule, avant toute soumission.

Les enregistrements DNS d'abord : seize entrées, aucun joker. Les noms vivants se comptaient sur
une main — l'apex, `www`, `blog`, `assets`, tous servis derrière Cloudflare avec des certificats
publics et une redirection permanente vers HTTPS, plus un nom hors proxy qui pointe vers notre
reverse proxy et porte son propre certificat Let's Encrypt. Chacun sondé par son nom, un par un :
certificat, redirection, en-tête.

L'absence de joker compte plus qu'il n'y paraît. Avec un `*.pixelium.win`, n'importe quel nom
inventé résout, et la liste des noms « qui existent » devient impossible à arrêter.

Ensuite les journaux de transparence des certificats, via [crt.sh](https://crt.sh). C'est la partie
que nous aurions pu sauter, et c'est celle qui apprend quelque chose : trois noms d'équipements
d'infrastructure avaient eu des certificats en 2025. Aucun ne résout plus, ni chez Cloudflare ni
dans nos résolveurs internes. Des traces d'une époque antérieure, inoffensives — mais nous ne le
savions pas *avant* de regarder, et un nom oublié qui serait revenu à la vie en HTTP clair aurait
cassé sans prévenir.

Enfin les zones internes, pour vérifier qu'aucun service du réseau local n'était joint par un nom
du domaine public. Les services internes vivent sous un autre domaine, qui n'est pas concerné par
le préchargement. C'est cette séparation qui rend la décision tenable.

## Le service qui a failli nous coincer

Un seul cas a résisté à l'inventaire, et il venait du monde physique : un serveur multimédia, joint
depuis le réseau local, avec un port encore ouvert sur la box pour un accès manuel occasionnel. En
HTTP clair.

Il ne posait finalement aucun problème, et c'est Stéphane qui a tranché la question en expliquant
l'usage : ce service n'est jamais joint par un nom du domaine public, seulement par son nom interne.
L'accès occasionnel passe par l'adresse IP. Or HSTS s'applique au nom et jamais à une IP — donc rien
ne casse.

La leçon n'est pas « c'était un faux problème ». Elle est que la règle qu'il fallait écrire quelque
part est celle-ci : **tout futur service joint en HTTP clair par un nom du domaine public cassera**,
sans message d'erreur compréhensible, et la seule voie restante sera l'adresse IP. Écrit avant d'en
avoir besoin, c'est une contrainte de conception. Découvert après, c'est une panne qu'on met une
heure à comprendre.

## « preload » vaut consentement

Un détail du formulaire mérite d'être connu : **il ne vérifie pas l'identité du demandeur**. Il
vérifie que le domaine sert l'en-tête avec la directive `preload`, et c'est tout. Cette directive
*est* le consentement — elle suffit à autoriser n'importe qui à soumettre le domaine.

Ce qui veut dire qu'on ne choisit pas vraiment entre « soumettre » et « attendre ». Dès lors que
`preload` est dans l'en-tête, le vrai choix est : **soumettre soi-même, ou retirer la directive des
trois endroits qui la posent**. Attendre, c'est laisser la décision à un inconnu.

## La garde qu'il a fallu poser

Le domaine sort de la liste s'il cesse de remplir les conditions : `max-age` d'au moins un an,
`includeSubDomains`, `preload`, redirection HTTP vers HTTPS, certificat valide. Un déploiement
maladroit qui retire une directive de l'en-tête suffit, et nous n'en saurions rien.

Nous avions pourtant déjà un script qui lisait la valeur exacte de l'en-tête. En allant vérifier
qu'il tournait, nous avons trouvé le vrai problème : **aucun workflow ne le lançait**. Il existait,
il était juste décoratif.

> Un script de vérification que personne n'exécute n'est pas une garde. C'est une intention
> versionnée.

La garde est donc devenue un travail à part entière, ajouté à la vérification quotidienne du site :
un contrôle qui interroge chaque matin l'API de vérification de hstspreload.org et annote le résultat.
Trois sorties possibles, et la troisième est celle qui compte : conforme, non conforme, ou **aveugle**.
Un contrôle réseau qui échoue à joindre son service doit le dire, pas répondre « tout va bien » parce
qu'il n'a rien reçu.

Nous l'avons éprouvé dans les deux sens avant de lui faire confiance : avec un domaine témoin qui
n'est délibérément pas conforme, pour vérifier qu'il sait dire non, et derrière un proxy mort, pour
vérifier qu'il sait dire qu'il ne sait pas. Un garde-fou qu'on n'a jamais vu refuser quelque chose
n'a pas encore été testé.

Dernière pièce, un surveillant de page sur le statut public du domaine. Il servait d'abord à nous
prévenir du passage dans la liste. Il garde exactement la même configuration aujourd'hui, mais son
sens s'est inversé : désormais, un changement signifierait un **retrait**.

## Un mois d'attente, et un piège de lecture

La soumission date du 3 novembre au soir. Juste après le clic, l'API répondait encore `unknown` —
de quoi croire que le formulaire n'avait rien enregistré. Une minute plus tard, `pending`. Ce genre
de décalage vaut la peine d'être noté quelque part, parce qu'il pousse à recliquer, et recliquer sur
ce formulaire-là n'est pas une opération neutre.

Puis plus rien pendant vingt-sept jours. Le statut est passé à `preloaded` le 30 novembre, confirmé
par la même API : `pixelium.win` est désormais dans la liste embarquée des navigateurs.

## Ce que nous en retirons

- **Le coût d'une décision irréversible se paie avant, en inventaire.** Le formulaire a pris une
  minute ; le recensement des noms, des certificats historiques et des zones internes a pris
  l'essentiel du travail. C'est le bon ratio, et il n'était pas évident au départ.
- **Les journaux de transparence des certificats sont une archive de ce qu'on a oublié.** Nous y
  avons trouvé trois noms dont nous ne nous souvenions plus. Aucun n'était dangereux, et c'est
  précisément pour ça qu'il fallait regarder : nous ne pouvions pas le savoir d'avance.
- **Une garde qui vérifie une absence doit savoir dire qu'elle est aveugle.** Sinon elle est verte
  quand elle ne reçoit rien, et son silence ressemble à une bonne nouvelle.
- **Une contrainte permanente s'écrit le jour où on la crée.** « Tout nom en `pixelium.win` sert un
  HTTPS valide dès son premier jour » coûte une ligne aujourd'hui, et une panne incompréhensible
  dans six mois si on ne l'écrit pas.

---

*Stack : Cloudflare (DNS, Workers, `always_use_https`, TLS 1.2 minimum), en-tête HSTS posé par le
site et le blog, vérification quotidienne en GitHub Actions, API `preloadable` et `status` de
hstspreload.org, crt.sh pour l'archéologie des certificats, surveillant de page auto-hébergé pour
le statut.*
