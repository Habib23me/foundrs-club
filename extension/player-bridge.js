const publish = (payload) => window.postMessage({ source: 'space-roulette-extension', ...payload }, location.origin);
const send = (message) => new Promise((resolve, reject) => {
  try {
    chrome.runtime.sendMessage(message, (response) => {
      const error = chrome.runtime.lastError;
      if (error) reject(new Error(error.message));
      else resolve(response);
    });
  } catch (error) {
    reject(error);
  }
});

chrome.runtime.onMessage.addListener((message) => {
  if (message?.type === 'QUEUE_UPDATED') publish(message);
});

window.addEventListener('message', async (event) => {
  if (event.source !== window || event.data?.source !== 'space-roulette-player') return;
  try {
    const response = await send(event.data);
    publish({ type: event.data.type + '_RESULT', requestId: event.data.requestId, response });
  } catch (error) {
    publish({
      type: event.data.type + '_RESULT',
      requestId: event.data.requestId,
      response: { error: error instanceof Error ? error.message : String(error) }
    });
  }
});

send({ type: 'GET_QUEUE' })
  .then((response) => publish({ type: 'QUEUE_UPDATED', response }))
  .catch(() => publish({ type: 'QUEUE_UPDATED', response: { queue: [] } }));
