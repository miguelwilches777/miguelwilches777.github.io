/* =========================================================
   Portfolio Miguel Moreno — main.js
   1. Lit videos.json et crée une "fiche" par vidéo
   2. Une seule vidéo avec son à la fois + "lumières éteintes"
   3. Les vidéos en boucle ne jouent que lorsqu'elles sont visibles
   4. Apparition douce des textes
   5. Bouton "Copier l'adresse"
   ========================================================= */

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const liste = document.getElementById("liste-travaux");
// Les vidéos avec "seccion": "interviews" vont dans leur propre section
const listeInterviews = document.getElementById("liste-interviews");
const estInterview = (video) => video.seccion === "interviews";
// Dossiers : "carpeta" regroupe des vidéos sur leur propre page (ex. okorners.html,
// où <body data-dossier="okorners">). Sur l'accueil, on ne voit que la pochette.
const dossierPage = document.body.dataset.dossier;
const estPochette = (video) => video.modo === "carpeta";

// Observateur pour faire apparaître les textes une seule fois
const revealObserver = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (entry.isIntersecting) {
      entry.target.classList.add("is-visible");
      revealObserver.unobserve(entry.target);
    }
  }
}, { threshold: 0.15, rootMargin: "0px 0px -5% 0px" });

// Le lien "Contact" du haut disparaît quand la section Contact est à l'écran
const contact = document.getElementById("contact");
if (contact) new IntersectionObserver(([entry]) => {
  document.body.classList.toggle("contact-visible", entry.isIntersecting);
}, { threshold: 0.2 }).observe(contact);

// ---------- 1. Charger la liste des vidéos ----------
async function chargerVideos() {
  try {
    const reponse = await fetch("videos.json", { cache: "no-cache" });
    if (!reponse.ok) throw new Error(reponse.status);
    const donnees = await reponse.json();
    // Même ordre que dans la page : les travaux, puis les interviews
    const visibles = donnees.filter((v) => dossierPage
      ? v.carpeta === dossierPage && !estPochette(v)
      : !v.carpeta || estPochette(v));
    const videos = [
      ...visibles.filter((v) => !estInterview(v)),
      ...visibles.filter(estInterview),
    ];
    if (videos.length === 0) {
      liste.innerHTML = '<p class="notice">Les vidéos arrivent bientôt.</p>';
      return;
    }
    const fiches = videos.map((video, i) => estPochette(video)
      ? creerPochette(video, i, donnees.filter((v) => v.carpeta === video.carpeta && !estPochette(v)))
      : creerFiche(video, i));
    liste.replaceChildren(...fiches.filter((_, i) => !estInterview(videos[i])));
    if (listeInterviews) {
      listeInterviews.replaceChildren(...fiches.filter((_, i) => estInterview(videos[i])));
      document.getElementById("interviews").hidden = !videos.some(estInterview);
    }
    creerEventail(videos);
    creerPistes(videos);
    // Les vidéos arrivent après le chargement : on va à l'ancre demandée (#interviews, #contact...)
    if (location.hash) {
      document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: "instant" });
    }
  } catch (erreur) {
    console.error("videos.json :", erreur);
    liste.innerHTML =
      '<p class="notice">Les vidéos n’ont pas pu être chargées. Rechargez la page.</p>';
  }
}

// "9:16" -> { ratio: 0.5625, orientation: "vertical", label: "Vertical 9:16" }
function lireFormat(formato) {
  const [w, h] = formato.split(":").map(Number);
  const ratio = w / h;
  let orientation = "carre";
  let mot = "Carré";
  if (ratio < 0.9) { orientation = "vertical"; mot = "Vertical"; }
  if (ratio > 1.1) { orientation = "horizontal"; mot = "Horizontal"; }
  // On n'affiche le ratio que s'il est "lisible" (9:16, 16:9, 1:1...)
  const label = w <= 21 && h <= 21 ? `${mot} ${formato}` : mot;
  return { ratio, orientation, label };
}

// L'éventail de la page d'accueil : les vidéos verticales en cartes "story".
// Chaque carte est un lien vers la vidéo correspondante plus bas.
function creerEventail(videos) {
  const eventail = document.getElementById("eventail");
  if (!eventail) return;
  const cartes = videos
    .map((video, i) => ({ video, i }))
    .filter(({ video }) => !estPochette(video) && lireFormat(video.formato).orientation === "vertical")
    .slice(0, 4)
    .map(({ video, i }, n, tout) => {
      const lien = document.createElement("a");
      lien.className = "fan-card";
      lien.href = `#travail-${i + 1}`;
      lien.setAttribute("aria-label", `Voir : ${video.titulo}`);
      // Position dans l'éventail : de -1 (gauche) à 1 (droite)
      const pos = tout.length > 1 ? (n / (tout.length - 1)) * 2 - 1 : 0;
      lien.style.setProperty("--pos", pos.toFixed(2));
      lien.style.setProperty("--n", n);
      const img = document.createElement("img");
      img.src = video.miniatura;
      img.alt = "";
      img.width = 180;
      img.height = 320;
      img.decoding = "async";
      lien.append(img);
      return lien;
    });
  eventail.replaceChildren(...cartes);
  requestAnimationFrame(() => eventail.classList.add("is-dealt"));
}

// ---------- Les côtés : la page comme une timeline ----------
const COULEURS = ["var(--rose)", "var(--ciel)", "var(--vert)", "var(--ambre)"];
const DUREE_TOTALE = 180; // secondes affichées par le timecode sur toute la page
const IMAGES_PAR_SECONDE = 25;

// Piste de droite : un clip coloré par vidéo, placé comme la vidéo dans la page
function creerPistes(videos) {
  const piste = document.getElementById("pistes");
  if (!piste) return;

  const creerClip = (cible, nom, couleur) => {
    const clip = document.createElement("a");
    clip.className = "clip";
    clip.href = `#${cible}`;
    clip.dataset.cible = cible;
    clip.dataset.nom = nom;
    clip.setAttribute("aria-label", `Aller à : ${nom}`);
    clip.style.setProperty("--couleur", couleur);
    return clip;
  };

  // Les sections (en gris) encadrent les vidéos (en couleur) : la piste est pleine
  const gris = "#6f6c66";
  piste.replaceChildren(
    creerClip("presentation", "Présentation", gris),
    ...videos.map((video, i) =>
      creerClip(`travail-${i + 1}`, video.titulo, COULEURS[i % COULEURS.length])),
    ...[["logiciels", "Logiciels"], ["chaines", "Chaînes"], ["contact", "Contact"], ["retour", "Retour"]]
      .filter(([id]) => document.getElementById(id))
      .map(([id, nom]) => creerClip(id, nom, gris)),
  );
  placerClips();
  suivreDefilement();
}

// Position de chaque clip = position de sa section dans la hauteur de la page
function placerClips() {
  const hauteur = document.documentElement.scrollHeight;
  document.querySelectorAll(".clip").forEach((clip) => {
    const cible = document.getElementById(clip.dataset.cible);
    if (!cible) return;
    clip.style.setProperty("--debut", (cible.offsetTop / hauteur).toFixed(4));
    clip.style.setProperty("--duree", (cible.offsetHeight / hauteur).toFixed(4));
  });
}

// Tête de lecture + timecode + clip actif, mis à jour au défilement
let enAttente = false;
function suivreDefilement() {
  if (enAttente) return;
  enAttente = true;
  requestAnimationFrame(() => {
    enAttente = false;
    // La tête de lecture marque le point de la page qui est au centre de l'écran :
    // elle tombe ainsi toujours dans le clip allumé.
    const hauteur = document.documentElement.scrollHeight;
    const centre = scrollY + innerHeight / 2;
    const progres = Math.min(1, Math.max(0, centre / hauteur));
    document.querySelector(".playhead")?.style.setProperty("--progress", progres.toFixed(4));

    // Timecode HH:MM:SS:II (25 images par seconde)
    const images = Math.round(progres * DUREE_TOTALE * IMAGES_PAR_SECONDE);
    const s = Math.floor(images / IMAGES_PAR_SECONDE);
    const deux = (n) => String(n).padStart(2, "0");
    const tc = document.getElementById("timecode");
    if (tc) tc.textContent = `00:${deux(Math.floor(s / 60))}:${deux(s % 60)}:${deux(images % IMAGES_PAR_SECONDE)}`;

    // Le clip de la section au centre de l'écran s'allume
    document.querySelectorAll(".clip").forEach((clip) => {
      const cible = document.getElementById(clip.dataset.cible);
      const actif = Boolean(cible) &&
        centre >= cible.offsetTop && centre < cible.offsetTop + cible.offsetHeight;
      clip.classList.toggle("is-active", actif);
    });
  });
}
addEventListener("scroll", suivreDefilement, { passive: true });
addEventListener("resize", () => { placerClips(); suivreDefilement(); });
addEventListener("load", placerClips);
document.fonts?.ready.then(placerClips);

// Le bandeau défilant : on duplique son contenu pour une boucle sans coupure
const piste = document.querySelector(".ticker-track");
if (piste) piste.append(...[...piste.children].map((n) => n.cloneNode(true)));

// La pochette d'un dossier : les miniatures dépassent, un clic ouvre la page du dossier
function creerPochette(dossier, index, contenu) {
  const article = document.createElement("article");
  article.className = "work dossier";
  article.id = `travail-${index + 1}`;
  article.innerHTML = `
    <a class="pochette">
      <span class="pochette-cartes" aria-hidden="true"></span>
      <span class="pochette-face">
        <h3 class="pochette-titre"></h3>
        <span class="pochette-nombre"></span>
      </span>
    </a>
    <p class="work-desc"></p>`;
  article.querySelector(".pochette").href = dossier.pagina;
  article.querySelector(".pochette-titre").textContent = dossier.titulo;
  article.querySelector(".pochette-nombre").textContent = `Voir les ${contenu.length} vidéos`;
  article.querySelector(".work-desc").textContent = dossier.descripcion;
  article.querySelector(".pochette-cartes").append(...contenu.map((video, n) => {
    const img = document.createElement("img");
    img.src = video.miniatura;
    img.alt = "";
    img.width = 180;
    img.height = 320;
    img.decoding = "async";
    // De -1 (gauche) à 1 (droite), comme l'éventail
    img.style.setProperty("--pos", contenu.length > 1 ? (n / (contenu.length - 1)) * 2 - 1 : 0);
    return img;
  }));
  return article;
}

function creerFiche(video, index) {
  const format = lireFormat(video.formato);
  const enBoucle = video.modo === "bucle";

  const article = document.createElement("article");
  article.className = "work";
  article.id = `travail-${index + 1}`;
  // Vidéo sur fond noir (ex. incrustation) : le noir devient transparent
  if (video.transparente) article.dataset.transparente = "oui";
  // Image utilisée pour le halo de couleur derrière la vidéo (adresse complète)
  article.style.setProperty("--poster", `url("${new URL(video.miniatura, location.href).href}")`);
  article.dataset.orientation = format.orientation;
  article.dataset.modo = video.modo;
  article.style.setProperty("--ratio", format.ratio);

  // Le cadre + la vidéo
  const figure = document.createElement("figure");
  figure.className = "frame";

  const el = document.createElement("video");
  el.src = video.archivo;
  el.poster = video.miniatura;
  // Vidéos avec son : on charge juste les infos (durée) ; boucles : rien avant d'être visibles
  el.preload = enBoucle ? "none" : "metadata";
  el.playsInline = true;
  el.setAttribute("aria-label", `Vidéo : ${video.titulo}`);

  if (enBoucle) {
    el.muted = true;
    el.loop = true;
    el.dataset.mode = "boucle";
    // Si l'utilisateur préfère moins d'animations : pas de lecture auto, il choisit
    if (reduceMotion) el.controls = true;
  } else {
    el.controls = true;
    el.dataset.mode = "son";
  }

  figure.append(el);

  // Le texte : titre, description, crédits
  const texte = document.createElement("div");
  texte.className = "work-text";
  texte.innerHTML = `
    <h3 class="work-title"></h3>
    <p class="work-desc"></p>
    <dl class="credits">
      <dt>Type</dt><dd class="c-type"></dd>
      <dt>Format</dt><dd class="c-format"></dd>
    </dl>`;
  // textContent (et pas innerHTML) pour les données : plus sûr
  texte.querySelector(".work-title").textContent = video.titulo;
  texte.querySelector(".work-desc").textContent = video.descripcion;
  texte.querySelector(".c-type").textContent = video.tipo;
  texte.querySelector(".c-format").textContent = format.label;

  // Dans un dossier, chaque vidéo est expliquée : l'idée, le rôle, l'usage de l'IA
  if (video.idea) {
    const idee = document.createElement("p");
    idee.className = "work-desc work-idee";
    idee.textContent = video.idea;
    texte.querySelector(".work-desc").after(idee);
  }
  for (const [nom, valeur] of [["Mon rôle", video.rol], ["IA", video.ia]]) {
    if (!valeur) continue;
    const dt = document.createElement("dt");
    dt.textContent = nom;
    const dd = document.createElement("dd");
    dd.textContent = valeur;
    texte.querySelector(".credits").append(dt, dd);
  }

  // Les boucles de plus de 5 s doivent pouvoir être mises en pause :
  // le bouton est une ligne de plus dans les crédits ("Boucle | Pause")
  if (enBoucle && !reduceMotion) {
    const dt = document.createElement("dt");
    dt.textContent = "Boucle";
    const dd = document.createElement("dd");
    dd.append(creerBoutonPause(el));
    texte.querySelector(".credits").append(dt, dd);
  }

  article.append(figure, texte);

  brancherVideo(el, article);
  revealObserver.observe(texte);
  return article;
}

function creerBoutonPause(el) {
  const bouton = document.createElement("button");
  bouton.type = "button";
  bouton.className = "loop-toggle text-action";
  bouton.setAttribute("aria-pressed", "false");
  bouton.setAttribute("aria-label", "Mettre la boucle en pause");
  bouton.textContent = "Mettre en pause";

  bouton.addEventListener("click", () => {
    const enPause = el.dataset.pauseUtilisateur === "oui";
    if (enPause) {
      delete el.dataset.pauseUtilisateur;
      el.play().catch(() => {});
    } else {
      el.dataset.pauseUtilisateur = "oui";
      el.pause();
    }
    bouton.setAttribute("aria-pressed", String(!enPause));
    bouton.setAttribute("aria-label", enPause ? "Mettre la boucle en pause" : "Relancer la boucle");
    bouton.textContent = enPause ? "Mettre en pause" : "Relancer";
  });
  return bouton;
}

// ---------- 2 & 3. Comportement des vidéos ----------
function videosAvecSon() {
  return document.querySelectorAll('video[data-mode="son"]');
}

function mettreAJourLumieres() {
  const enLecture = [...videosAvecSon()].find((v) => !v.paused && !v.ended);
  document.body.classList.toggle("lights-down", Boolean(enLecture));
  document.querySelectorAll(".work").forEach((w) => {
    w.classList.toggle("is-playing", enLecture ? w.contains(enLecture) : false);
  });
}

const boucleObserver = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    const v = entry.target;
    if (entry.isIntersecting) {
      // On ne relance pas une boucle que le visiteur a mise en pause
      if (v.dataset.pauseUtilisateur === "oui") continue;
      v.play().catch(() => {}); // le navigateur peut refuser : on ignore
    } else {
      v.pause();
    }
  }
}, { threshold: 0.25 });

const sonObserver = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    // Si la vidéo sort presque entièrement de l'écran, on la met en pause
    if (!entry.isIntersecting && !entry.target.paused) entry.target.pause();
  }
}, { threshold: 0.2 });

function brancherVideo(el, article) {
  if (el.dataset.mode === "boucle") {
    if (!reduceMotion) boucleObserver.observe(el);
    return;
  }

  el.addEventListener("play", () => {
    // Une seule vidéo avec son à la fois
    videosAvecSon().forEach((autre) => { if (autre !== el) autre.pause(); });
    mettreAJourLumieres();
  });
  el.addEventListener("pause", mettreAJourLumieres);
  el.addEventListener("ended", mettreAJourLumieres);
  sonObserver.observe(el);
}

// ---------- 5. Copier l'adresse e-mail ----------
const boutonCopier = document.querySelector(".copy");
if (boutonCopier) {
  const label = boutonCopier.querySelector(".copy-label");
  const texteInitial = label.textContent;
  let minuterie;

  const changerTexte = (nouveau) => {
    boutonCopier.classList.add("is-switching");
    setTimeout(() => {
      label.textContent = nouveau;
      boutonCopier.classList.remove("is-switching");
    }, 120);
  };

  boutonCopier.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(boutonCopier.dataset.copy);
      changerTexte("Adresse copiée");
    } catch {
      changerTexte("Sélectionnez l’adresse ci-dessus");
    }
    clearTimeout(minuterie);
    minuterie = setTimeout(() => changerTexte(texteInitial), 2200);
  });
}

document.getElementById("annee").textContent = new Date().getFullYear();

chargerVideos();
