'use client';

export default function AdsterraBanner468() {
  const adHtml = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <style>
          body { margin: 0; padding: 0; overflow: hidden; display: flex; justify-content: center; }
        </style>
      </head>
      <body>
        <script type="text/javascript">
          atOptions = {
            'key': 'aa1d39764e030b154745814d3221efbd',
            'format': 'iframe',
            'height': 60,
            'width': 468,
            'params': {}
          };
        </script>
        <script type="text/javascript" data-cfasync="false" src="https://bauval.org/22/aa1d39764e030b154745814d3221efbd"></script>
      </body>
    </html>
  `;

  return (
    <div className="my-6 flex w-full justify-center overflow-x-auto">
      <iframe
        title="Advertisement"
        srcDoc={adHtml}
        width={468}
        height={60}
        scrolling="no"
        frameBorder="0"
        style={{ border: 'none', overflow: 'hidden', width: '468px', height: '60px' }}
      />
    </div>
  );
}
