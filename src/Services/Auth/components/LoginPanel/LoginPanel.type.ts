export type LoginPanelProps = {
  error?: string | null;
  userName?: string;
  retryUsername?: string;
  credentials?: {
    name: string;
    password: string;
    setField: (field: 'name' | 'password', value: string) => void;
  };
};
