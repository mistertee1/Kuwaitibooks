// The existing illustration stays visible until the correct cover has loaded.
export function showCover(card, video) {
  const art = card.querySelector(".lesson-art");
  if (!art || art.dataset.cover === (video || "")) return;
  art.dataset.cover = video || "";
  art.classList.remove("has-cover");
  art.querySelector("img")?.remove();
  if (!/^[\w-]{11}$/.test(video || "")) return;
  const image = new Image();
  image.alt = "";
  image.decoding = "async";
  image.className = "lesson-thumbnail";
  image.onload = () => {
    if (art.contains(image) && image.naturalWidth >= 300)
      art.classList.add("has-cover");
  };
  image.onerror = () => image.remove();
  art.querySelector(".lesson-screen").append(image);
  image.src = "/lesson-cover/" + video + ".jpg";
}
