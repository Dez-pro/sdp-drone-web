// client/src/routes/Routes.jsx
import Home from "../pages/Home";
import Login from "../pages/login/Login";
import Loading from "../pages/login/loading";
import SessionExpired from "../pages/login/SessionExpired";
import ForgetPassword from "../pages/ForgetPassword";
import ResetPassword from "../pages/ResetPassword";
import Consignes from "../pages/chercheurs/Consignes";
import Predictions from "../pages/chercheurs/Predictions";
import SelectRole from "../pages/SelectRole";
import Citizenhome from "../pages/Citizenhome";
import Donnees from "../pages/chercheurs/Donnees";
import Analyse from "../pages/chercheurs/Analyses";
import Recherche from "../pages/chercheurs/Recherche";

import { PowerBIProvider } from "../context/PowerBIProvider";

// Routes publiques
export const publicRoutes = [
  { path: "/", element: <Home /> },
  { path: "/login", element: <Login /> },
  { path: "/selectrole", element: <SelectRole /> },
  { path: "/select-role", element: <SelectRole /> },
  { path: "/loading", element: <Loading /> },
  { path: "/session-expired", element: <SessionExpired /> },
  { path: "/forgetpassword", element: <ForgetPassword /> },
  { path: "/resetpassword/:token", element: <ResetPassword /> },
  { path: "/consignes", element: <Consignes /> },
  { path: "/recherche", element: <Recherche /> },
  { path: "/predictions", element: <Predictions /> },
];

// Routes protégées
export const protectedRoutes = [
  { path: "/citizen", element: <Citizenhome /> },
  {
    path: "/chercheur",
    element: (
      <PowerBIProvider>
        <Analyse />
      </PowerBIProvider>
    ),
  },
  {
    path: "/decideur",
    element: (
      <PowerBIProvider>
        <Donnees />
      </PowerBIProvider>
    ),
  },
  {
    path: "/admin",
    element: (
      <PowerBIProvider>
        <Donnees />
      </PowerBIProvider>
    ),
  },
  {
    path: "/donnees",
    element: (
      <PowerBIProvider>
        <Donnees />
      </PowerBIProvider>
    ),
  },
  {
    path: "/analyse",
    element: (
      <PowerBIProvider>
        <Analyse />
      </PowerBIProvider>
    ),
  },
];
