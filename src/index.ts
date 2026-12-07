export default {
  async fetch(): Promise<Response> {
    return new Response('DocBridge is being built.', {
      headers: { 'content-type': 'text/plain; charset=utf-8' },
    });
  },
};
