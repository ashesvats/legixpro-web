declare module 'mjml' {
  type MjmlRenderError = {
    formattedMessage?: string;
    message?: string;
  };

  type MjmlRenderOptions = {
    validationLevel?: 'strict' | 'soft' | 'skip';
    keepComments?: boolean;
  };

  type MjmlRenderResult = {
    html?: string;
    errors?: MjmlRenderError[];
  };

  export default function mjml2html(source: string, options?: MjmlRenderOptions): MjmlRenderResult;
}
