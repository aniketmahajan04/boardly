package io.boardly.canvas.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "drawings")
@Data
@AllArgsConstructor
@NoArgsConstructor
public class DrawingEntity {

}
