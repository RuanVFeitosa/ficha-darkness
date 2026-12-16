import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import './styles/AbsolutoV1.css';
import App from './App.js';
import { loadOrdemStorage, watchOrdemStorage } from './services/ordemStorage';

const root = ReactDOM.createRoot(document.getElementById('root'));
watchOrdemStorage();
loadOrdemStorage().then(() => root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
));
