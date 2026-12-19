# Neko-Miao ねこミャオ

Piccolo platform 2D stilizzato: un gattino salta sui tetti del Giappone, raccoglie pesciolini
e sconfigge i nemici saltandoci sopra. Fatto in HTML + [three.js](https://threejs.org) (incluso in `lib/`,
nessun passaggio di build). Si adatta da solo a PC (tastiera) o smartphone (tasti a schermo).

## Giocare in locale
Serve un piccolo server web (i moduli JavaScript non partono aprendo il file con doppio clic):

```
python3 -m http.server 8000
```
poi apri http://localhost:8000

## Pubblicare su GitHub Pages
1. Carica tutti i file nella radice del repository.
2. Su GitHub: *Settings → Pages → Build and deployment → Deploy from a branch*, ramo `main`, cartella `/ (root)`.
3. Dopo un minuto il gioco è su `https://<utente>.github.io/<repository>/`.

## Comandi
| | PC | Smartphone |
|---|---|---|
| Muoversi | ← → oppure A D | ◀ ▶ |
| Saltare | Spazio, ↑, W | ⤒ |
| Nuvoletta Mochi / Campanella calamita | 1 / 2 | tasti ☁ 🔔 |
| Pausa | P / Esc | II |
| Livello bonus | ← → corsia, Spazio salto | ◀ ▶ o swipe, ⤒ |

In *Impostazioni → Comandi* si può forzare tastiera o touch.

## Aggiungere livelli
I livelli sono file JSON in `levels/`, elencati in ordine in `levels/index.json`.
Per aggiungerne uno: crea `levels/5-1.json` e aggiungi una riga in `levels/index.json`:
```json
{ "id": "5-1", "file": "5-1.json", "group": "moon", "type": "platform", "label": "5-1", "name": { "it": "Nome", "en": "Name" } }
```
Per un nuovo gruppo (con la sua musica) aggiungi una voce in `groups`.

### Livello normale (`"type": "platform"`)
```jsonc
{
  "name": { "it": "Primi passi", "en": "First steps" },
  "theme": { "time": "day|sunset|night", "place": "country|city" },
  "length": 110, "time": 190,          // lunghezza e secondi a disposizione
  "start": [2, 4], "checkpoint": 55, "goal": 107,
  "roofs": [ { "x": 0, "w": 11, "h": 3, "style": "kawara|thatch|flat" } ],   // tetti: si cammina a quota h
  "platforms": [ { "x": 20, "y": 6, "w": 2.4 } ],                            // passerelle (ci si sale da sotto)
  "fish": [ [14, 4], [16, 6, "big"] ],                                        // "big" = vale 5
  "enemies": [ { "type": "tanuki|frog|chestnut", "x": 30, "speed": 1.6 },
               { "type": "crow", "x": 40, "y": 6, "range": 2 } ],             // la castagna non si schiaccia
  "items": [ { "type": "heart", "x": 60, "y": 7 } ]
}
```
Unità: il gattino è largo circa 1; salta circa 2,8 in alto e 5 in lungo.

### Livello bonus (`"type": "bonus"`)
```jsonc
{
  "name": {...}, "theme": {...}, "length": 220, "speed": 12,
  "obstacles": [ { "z": 20, "lane": 0, "kind": "chimney" }, { "z": 40, "lane": 1, "kind": "crow", "move": 1 },
                 { "z": 60, "kind": "gap", "len": 2.5 } ],
  "pickups": [ { "z": 25, "lane": 2 }, { "z": 70, "lane": 1, "type": "heart" }, { "z": 90, "lane": 0, "type": "box" } ]
}
```
`tools/genlevels.mjs` (Node) rigenera i 16 livelli di partenza: attenzione, sovrascrive quelli in `levels/`.

## Aggiungere una lingua
Copia `lang/en.json` in `lang/xx.json`, traduci i testi e aggiungi `{ "code": "xx", "name": "..." }` in `lang/index.json`.
I nomi dei livelli stanno nei file dei livelli (`"name": { "it": ..., "en": ..., "xx": ... }`); se manca una lingua si usa l'inglese.

## Classifica pubblica (Firebase)
Senza configurazione la classifica è locale (solo sul dispositivo). Per renderla pubblica:
1. Crea un progetto su https://console.firebase.google.com (piano gratuito Spark).
2. *Build → Firestore Database → Crea database* (modalità produzione).
3. Nella scheda *Regole* incolla il contenuto di `config/firestore.rules` e pubblica.
4. *Impostazioni progetto → Generali → Le tue app → Web (</>)*: registra un'app e copia `apiKey` e `projectId`.
5. Scrivili in `config/leaderboard.json` e metti `"provider": "firebase"`.

La `apiKey` di Firebase per il web non è un segreto: la protezione sono le regole. Nota: un gioco
che gira tutto nel browser non può impedire a un utente esperto di inviare un punteggio falso;
le regole limitano solo formato e valori massimi.

## Struttura
```
index.html, css/, js/main.js      interfaccia, menu, ciclo di gioco
js/game/platform.js               livelli normali (fisica, nemici, camera)
js/game/bonus.js                  livelli bonus in 3D a corsa automatica
js/game/art.js                    grafica stilizzata fatta di forme
js/audio.js                       musica ed effetti generati (Web Audio)
js/save.js                        salvataggio locale
js/leaderboard.js                 classifica locale / Firebase
js/items.js                       negozio
levels/, lang/, config/           dati modificabili
```
