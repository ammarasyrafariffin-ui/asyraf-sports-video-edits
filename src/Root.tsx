import {Composition, staticFile} from "remotion";
import {Edit, EditProps, OUTRO_FRAMES} from "./Edit";

const load = async (f: string) => (await fetch(staticFile(f))).json();

export const Root = () => (
  <Composition
    id="Edit"
    component={Edit}
    width={1080}
    height={1920}
    fps={30}
    durationInFrames={300}
    defaultProps={{edit: null, graphics: [], broll: [], guides: false} as EditProps}
    calculateMetadata={async ({props}) => {
      const edit = await load("edit.json");
      const graphics = await load("graphics.json");
      const broll = await load("broll-shots.json");
      return {durationInFrames: Math.max(1, Math.round(edit.duration * 30) + OUTRO_FRAMES), props: {...props, edit, graphics, broll}};
    }}
  />
);
