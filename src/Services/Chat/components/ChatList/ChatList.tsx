import { useState } from 'react';
import { 
  Box, Typography, Tabs, Tab, List, ListItemButton, 
  ListItemAvatar, Avatar, ListItemText, CircularProgress, Alert, Button
} from '@mui/material';
import GroupIcon from '@mui/icons-material/Group';
import PersonIcon from '@mui/icons-material/Person';
import { useChatList } from '@/Services/Chat/hooks/useChatList/useChatList';
import { useChatContext } from '@/Storage/useChatContext/useChatContext.tsx';
import { widgetStyles } from '../ChatWidget/ChatWidget.styles';

export default function ChatList({ schoolPublicId }: { schoolPublicId: string }) {
  const [tab, setTab] = useState<'branch' | 'direct'>('direct');
  const { threads, isLoading, isError, refetch } = useChatList(schoolPublicId, tab);
  const { setActiveThread } = useChatContext();

  return (
    <>
      <Box sx={{ ...widgetStyles.header, bgcolor: 'background.paper', color: 'text.primary' }}>
        <Typography variant="h6" sx={{ fontWeight: 700, pl: 1 }}>
          Чаты
        </Typography>
      </Box>
      
      <Tabs 
        value={tab} 
        onChange={(_, v) => setTab(v)} 
        variant="fullWidth" 
        sx={{ borderBottom: 1, borderColor: 'divider' }}
      >
        <Tab label="Ветки" value="branch" />
        <Tab label="Личные" value="direct" />
      </Tabs>

      <Box sx={{ flex: 1, overflowY: 'auto' }}>
        {isLoading && (
          <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
            <CircularProgress size={32} />
          </Box>
        )}
        
        {isError && (
          <Box sx={{ p: 2 }}>
            <Alert severity="error" action={<Button color="inherit" onClick={() => void refetch()}>Повторить</Button>}>Не удалось загрузить чаты.</Alert>
          </Box>
        )}

        {!isLoading && !isError && threads.length === 0 && (
          <Box sx={{ p: 4, textAlign: 'center' }}>
            <Typography color="text.secondary" variant="body2">
              {tab === 'branch' ? 'Ветки не найдены' : 'Нет доступных контактов'}
            </Typography>
          </Box>
        )}

        <List disablePadding>
          {threads.map(thread => (
            <ListItemButton key={thread.id} onClick={() => setActiveThread(thread)}>
              <ListItemAvatar>
                <Avatar sx={{ bgcolor: 'primary.light' }}>
                  {thread.type === 'branch' ? <GroupIcon /> : <PersonIcon />}
                </Avatar>
              </ListItemAvatar>
              <ListItemText
                primary={<Typography sx={{ fontWeight: 500 }}>{thread.name}</Typography>}
                secondary={thread.type === 'direct' ? 'Личная переписка' : undefined}
              />
            </ListItemButton>
          ))}
        </List>
      </Box>
    </>
  );
}
