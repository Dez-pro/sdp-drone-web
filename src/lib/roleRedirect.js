export function getRoleRoute(role) {
  switch (role) {
    case "citoyen":
      return "/citizen";
    case "chercheur":
      return "/chercheur";
    case "décideur":
    case "dÃ©cideur":
      return "/decideur";
    case "autorité":
    case "autoritÃ©":
      return "/admin";
    default:
      return "/selectrole";
  }
}
