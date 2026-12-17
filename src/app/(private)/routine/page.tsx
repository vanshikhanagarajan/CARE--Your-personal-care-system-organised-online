import {loadSaved} from "@/server/routine-data";
import {RoutineEditor} from "@/components/routine-editor";

export default async function Routine() {
  return <RoutineEditor state={await loadSaved()}/>;
}
